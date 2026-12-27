import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import {
  type HousekeepingTask,
  type Room,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  type User,
  UserRole,
} from '../types';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLS,
  EmptyState,
  formatDate,
  INPUT_CLS,
  LABEL_CLS,
  Modal,
  SkeletonBlock,
  StatusText,
} from '../components/ui';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function HousekeepingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const canAssign =
    user?.role === UserRole.SUPER_ADMIN ||
    user?.role === UserRole.HOTEL_MANAGER ||
    user?.role === UserRole.RECEPTIONIST;
  const canDelete =
    user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.HOTEL_MANAGER;

  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [staff, setStaff] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [roomId, setRoomId] = useState('');
  const [assignedToUserId, setAssignedToUserId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>(TaskCategory.TURNOVER);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.NORMAL);
  const [scheduledDate, setScheduledDate] = useState(todayIso());
  const [scheduledTime, setScheduledTime] = useState('11:00');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hkRes, rRes] = await Promise.all([
        api.get('/housekeeping', {
          params: statusFilter !== 'ALL' ? { status: statusFilter } : undefined,
        }),
        api.get('/rooms'),
      ]);
      setTasks(hkRes.data.tasks || []);
      setStaff(hkRes.data.assignableStaff || []);
      setRooms(rRes.data.rooms || []);
    } catch (err) {
      showToast('error', 'Failed to load housekeeping schedule', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/housekeeping', {
        roomId,
        assignedToUserId: assignedToUserId || undefined,
        title,
        category,
        priority,
        scheduledDate,
        scheduledTime,
        notes,
      });
      showToast('success', 'Housekeeping task assigned');
      setCreateOpen(false);
      setTitle('');
      setNotes('');
      loadData();
    } catch (err) {
      showToast('error', 'Could not create task', getApiErrorMessage(err));
    }
  };

  const toggleChecklistItem = async (task: HousekeepingTask, itemId: string) => {
    const nextChecklist = task.checklist.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    const allDone = nextChecklist.every((c) => c.done);
    const nextStatus =
      allDone && task.status === TaskStatus.PENDING
        ? TaskStatus.COMPLETED
        : !allDone && task.status === TaskStatus.PENDING
          ? TaskStatus.IN_PROGRESS
          : task.status;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? { ...t, checklist: nextChecklist, status: nextStatus } : t
      )
    );
    try {
      await api.patch(`/housekeeping/${task.id}`, {
        checklist: nextChecklist,
        status: nextStatus,
      });
    } catch (err) {
      showToast('error', 'Checklist sync failed', getApiErrorMessage(err));
      loadData();
    }
  };

  const updateStatus = async (task: HousekeepingTask, status: TaskStatus) => {
    try {
      await api.patch(`/housekeeping/${task.id}`, { status });
      showToast(
        'success',
        `Room ${task.room?.roomNumber || ''} task ${status.replace('_', ' ').toLowerCase()}`
      );
      loadData();
    } catch (err) {
      showToast('error', 'Status update failed', getApiErrorMessage(err));
    }
  };

  const reassignStaff = async (task: HousekeepingTask, newStaffId: string) => {
    try {
      await api.patch(`/housekeeping/${task.id}`, { assignedToUserId: newStaffId });
      showToast('success', 'Assignment updated');
      loadData();
    } catch (err) {
      showToast('error', 'Reassignment failed', getApiErrorMessage(err));
    }
  };

  const deleteTask = async (id: string) => {
    try {
      await api.delete(`/housekeeping/${id}`);
      showToast('success', 'Task removed');
      loadData();
    } catch (err) {
      showToast('error', 'Could not delete task', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">Housekeeping</h2>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
            Assign room turnovers, track cleaning schedules, and complete verification checklists.
          </p>
        </div>
        {canAssign && (
          <button
            type="button"
            onClick={() => {
              if (!roomId && rooms[0]) setRoomId(rooms[0].id);
              setCreateOpen(true);
            }}
            className={BTN_PRIMARY}
          >
            <Plus className="w-4 h-4" />
            <span>Assign task</span>
          </button>
        )}
      </div>

      {/* Status Filter */}
      <div className="flex items-center gap-1 overflow-x-auto">
        {['ALL', ...Object.values(TaskStatus)].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              statusFilter === st
                ? 'bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D]'
                : 'text-[#5B6472] dark:text-[#9CA8B8] hover:bg-[#EFE9DF] dark:hover:bg-[#1B314E]'
            }`}
          >
            {st === 'ALL' ? 'All tasks' : st.replace('_', ' ').toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase())}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${CARD_CLS} p-5 space-y-3`}>
              <SkeletonBlock className="h-4 w-32" />
              <SkeletonBlock className="h-6 w-56" />
              <SkeletonBlock className="h-24 w-full" />
            </div>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className={CARD_CLS}>
          <EmptyState
            title="No housekeeping tasks"
            description="Assign a cleaning or inspection task to keep suite turnover on schedule."
            actionLabel={canAssign ? 'Assign task' : undefined}
            onAction={() => setCreateOpen(true)}
          />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {tasks.map((task) => {
            const doneCount = task.checklist.filter((c) => c.done).length;
            const pct = task.checklist.length
              ? Math.round((doneCount / task.checklist.length) * 100)
              : 0;
            return (
              <article key={task.id} className={`${CARD_CLS} p-5 flex flex-col gap-4`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#647082] dark:text-[#8E9EB3]">
                      <span className="font-mono font-semibold text-[#0B192C] dark:text-[#DFC48C]">
                        Room {task.room?.roomNumber || '—'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{task.category.replace('_', ' ')}</span>
                      <span aria-hidden="true">·</span>
                      <StatusText status={task.priority} />
                    </div>
                    <h3 className="font-display text-xl font-semibold mt-1 leading-snug">
                      {task.title}
                    </h3>
                    <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-0.5 tabular-nums">
                      Scheduled {formatDate(task.scheduledDate)} at {task.scheduledTime}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusText status={task.status} />
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteTask(task.id)}
                        aria-label="Delete task"
                        className="p-1 text-[#7E8794] hover:text-[#9E3E3E] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex justify-between text-[11px] text-[#647082] dark:text-[#8E9EB3] mb-1.5 tabular-nums">
                    <span>Cleaning checklist</span>
                    <span>
                      {doneCount}/{task.checklist.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#EFE9DF] dark:bg-[#1B314E] overflow-hidden">
                    <div
                      className="h-full bg-[#B68D40] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Interactive Checklist */}
                <ul className="space-y-2">
                  {task.checklist.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleChecklistItem(task, item.id)}
                        className="w-full flex items-center gap-2.5 text-left text-xs py-1 hover:text-[#96712D] dark:hover:text-[#DFC48C] transition-colors cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            item.done
                              ? 'bg-[#1B5E4A] border-[#1B5E4A] text-white'
                              : 'border-[#C8BBA6] dark:border-[#2E4666]'
                          }`}
                        >
                          {item.done && <Check className="w-3 h-3" />}
                        </span>
                        <span
                          className={
                            item.done
                              ? 'line-through text-[#7E8794] dark:text-[#6E8098]'
                              : 'text-[#0B192C] dark:text-[#E5DED2]'
                          }
                        >
                          {item.label}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>

                {task.notes && (
                  <p className="text-xs text-[#647082] dark:text-[#8E9EB3] italic">
                    Note: {task.notes}
                  </p>
                )}

                <div className="mt-auto pt-3 border-t border-[#EFE9DF] dark:border-[#1B314E] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#647082] dark:text-[#8E9EB3]">Assigned:</span>
                    {canAssign ? (
                      <select
                        value={task.assignedToUserId || ''}
                        onChange={(e) => reassignStaff(task, e.target.value)}
                        className="text-xs px-2 py-1 rounded border border-[#DDD3C3] dark:border-[#243B5A] bg-[#FAF7F2] dark:bg-[#0B192C]"
                      >
                        <option value="">Unassigned</option>
                        {staff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="font-medium">{task.assignedToName}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {task.status === TaskStatus.PENDING && (
                      <button
                        type="button"
                        onClick={() => updateStatus(task, TaskStatus.IN_PROGRESS)}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#DDD3C3] dark:border-[#243B5A] hover:bg-[#F5F0E8] dark:hover:bg-[#1B314E] cursor-pointer"
                      >
                        Start
                      </button>
                    )}
                    {(task.status === TaskStatus.PENDING ||
                      task.status === TaskStatus.IN_PROGRESS) && (
                      <button
                        type="button"
                        onClick={() => updateStatus(task, TaskStatus.COMPLETED)}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D] cursor-pointer"
                      >
                        Complete
                      </button>
                    )}
                    {canAssign && task.status === TaskStatus.COMPLETED && (
                      <button
                        type="button"
                        onClick={() => updateStatus(task, TaskStatus.VERIFIED)}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#1B5E4A] text-white cursor-pointer"
                      >
                        Verify & release
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Assign Task Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Assign Housekeeping Task"
        subtitle="Schedule cleaning, turnover, inspection, or engineering work."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Room</label>
              <select required value={roomId} onChange={(e) => setRoomId(e.target.value)} className={INPUT_CLS}>
                <option value="">Select room...</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.roomNumber} — {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Assign to staff</label>
              <select
                value={assignedToUserId}
                onChange={(e) => setAssignedToUserId(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">Unassigned</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.department})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Task title</label>
            <input
              required
              className={INPUT_CLS}
              placeholder="Deep clean & linen turnover"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className={INPUT_CLS}
              >
                {Object.values(TaskCategory).map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={INPUT_CLS}
              >
                {Object.values(TaskPriority).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Scheduled date</label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Time</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={INPUT_CLS}
              placeholder="Guest preference or inspection note..."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              Assign task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
