import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  API_ENDPOINTS,
  CORE_MODULES,
  DATABASE_SCHEMAS,
  ENV_VARS,
  PREVIEW_ACCOUNTS,
  PROJECT_INFO,
  PROJECT_STRUCTURE,
  ROLES_MATRIX,
  SECURITY_CONTROLS,
  SETUP_STEPS,
  TECH_STACK,
} from './projectDocsData';

const NAVY: [number, number, number] = [11, 25, 44];
const GOLD: [number, number, number] = [182, 141, 64];
const IVORY: [number, number, number] = [248, 245, 240];
const TEXT_DARK: [number, number, number] = [28, 37, 50];
const TEXT_MUTED: [number, number, number] = [96, 108, 125];

function addSectionHeader(doc: jsPDF, y: number, title: string, subtitle?: string): number {
  if (y > 248) {
    doc.addPage();
    y = 22;
  }
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.6);
  doc.line(14, y, 28, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text(title, 14, y + 6);

  let nextY = y + 10;
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(subtitle, 14, nextY + 1);
    nextY += 5;
  }
  return nextY + 2;
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const anyDoc = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return (anyDoc.lastAutoTable?.finalY ?? fallback) + 10;
}

export function downloadStayScapeProjectPdf(): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // ---------------- COVER PAGE ----------------
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Subtle gold accent frame rule
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.rect(14, 14, pageWidth - 28, pageHeight - 28);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...GOLD);
  doc.text('TECHNICAL SPECIFICATION & PROJECT BLUEPRINT', 26, 46);

  doc.setFont('times', 'bold');
  doc.setFontSize(46);
  doc.setTextColor(253, 252, 250);
  doc.text('Stay', 26, 76);
  const stayWidth = doc.getTextWidth('Stay');
  doc.setTextColor(...GOLD);
  doc.text('Scape', 26 + stayWidth, 76);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(18);
  doc.setTextColor(228, 221, 209);
  doc.text(PROJECT_INFO.tagline, 26, 90);

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.8);
  doc.line(26, 102, 78, 102);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(205, 214, 226);
  const summaryLines = doc.splitTextToSize(PROJECT_INFO.summary, pageWidth - 52);
  doc.text(summaryLines, 26, 118);

  // Key highlights box on cover
  doc.setFillColor(18, 37, 62);
  doc.rect(26, 166, pageWidth - 52, 46, 'F');
  doc.setDrawColor(48, 72, 102);
  doc.setLineWidth(0.3);
  doc.rect(26, 166, pageWidth - 52, 46);

  const highlights = [
    ['6', 'User Roles (RBAC)'],
    ['40+', 'Secured REST APIs'],
    ['7', 'Mongoose Schemas'],
    ['10', 'Luxury Suites'],
  ];
  const colW = (pageWidth - 52) / 4;
  highlights.forEach(([num, label], i) => {
    const cx = 26 + i * colW + colW / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...GOLD);
    doc.text(num, cx, 186, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(220, 227, 236);
    doc.text(label, cx, 196, { align: 'center' });
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(175, 190, 208);
  doc.text(`Version ${PROJECT_INFO.version}`, 26, 252);
  doc.text(`Generated ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, 26, 258);
  doc.text('React · Vite · Tailwind CSS · Node.js · Express · MongoDB Atlas', 26, 264);

  // ---------------- PAGE 2: STACK & DESIGN SYSTEM ----------------
  doc.addPage();
  let y = addSectionHeader(doc, 18, '1. Technology Stack', 'Full-stack architecture across frontend, backend, database, and payments.');

  autoTable(doc, {
    startY: y,
    head: [['Layer', 'Technology', 'Purpose']],
    body: TECH_STACK.map((row) => [row.layer, row.technology, row.purpose]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 8, cellPadding: 2.8 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' }, 1: { cellWidth: 50 } },
    margin: { left: 14, right: 14 },
  });
  y = getLastTableY(doc, y + 60);

  y = addSectionHeader(doc, y, '2. Luxury Design System', 'Palette and typography used consistently in both Light and Dark themes.');
  autoTable(doc, {
    startY: y,
    head: [['Color Token', 'Hex', 'Usage']],
    body: PROJECT_INFO.designPalette.map((c) => [c.name, c.hex, c.usage]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8.5 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 8, cellPadding: 2.6 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' }, 1: { cellWidth: 26, font: 'courier' } },
    margin: { left: 14, right: 14 },
  });
  y = getLastTableY(doc, y + 40);

  autoTable(doc, {
    startY: y,
    head: [['Typography Role', 'Font Family', 'Usage']],
    body: PROJECT_INFO.typography.map((t) => [t.role, t.font, t.usage]),
    theme: 'grid',
    headStyles: { fillColor: [30, 50, 76], textColor: [253, 252, 250], fontSize: 8.5 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 8, cellPadding: 2.6 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' }, 1: { cellWidth: 44 } },
    margin: { left: 14, right: 14 },
  });

  // ---------------- PAGE 3: MODULES & RBAC ----------------
  doc.addPage();
  y = addSectionHeader(doc, 18, '3. Core Functional Modules', 'End-to-end hotel operations implemented across frontend and backend.');
  autoTable(doc, {
    startY: y,
    head: [['Module', 'Capabilities & Workflows']],
    body: CORE_MODULES.map((m) => [m.name, m.features]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8.5 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 8, cellPadding: 3 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });
  y = getLastTableY(doc, y + 80);

  y = addSectionHeader(doc, y, '4. Role-Based Access Control Matrix', 'Permissions enforced on every Express backend route, not just in React.');
  autoTable(doc, {
    startY: y,
    head: [['Role', 'Dashboard', 'Rooms', 'Bookings', 'Guests', 'Billing', 'Housekeeping', 'Users']],
    body: ROLES_MATRIX.map((r) => [
      r.label,
      r.dashboards,
      r.rooms,
      r.bookings,
      r.guests,
      r.billing,
      r.housekeeping,
      r.users,
    ]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 6.8 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 6.5, cellPadding: 2.1 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 21, fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  // ---------------- PAGE 4: DATABASE & SECURITY ----------------
  doc.addPage();
  y = addSectionHeader(doc, 18, '5. Database Schemas (MongoDB / Mongoose)', 'Automatic dual-engine repository uses MongoDB Atlas when MONGODB_URI is set.');
  autoTable(doc, {
    startY: y,
    head: [['Collection', 'Fields & Attributes', 'Notes']],
    body: DATABASE_SCHEMAS.map((s) => [s.collection, s.fields, s.notes]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8.5 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 7.5, cellPadding: 2.8 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 32, font: 'courier', fontStyle: 'bold' }, 2: { cellWidth: 46 } },
    margin: { left: 14, right: 14 },
  });
  y = getLastTableY(doc, y + 60);

  y = addSectionHeader(doc, y, '6. Security & Safeguards', 'Built-in protections verified across authentication, bookings, and billing.');
  autoTable(doc, {
    startY: y,
    head: [['#', 'Safeguard']],
    body: SECURITY_CONTROLS.map((c, idx) => [String(idx + 1).padStart(2, '0'), c]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8.5 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 7.9, cellPadding: 2.5 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 12, font: 'courier', halign: 'center' } },
    margin: { left: 14, right: 14 },
  });

  // ---------------- PAGE 5: REST API REFERENCE ----------------
  doc.addPage();
  y = addSectionHeader(doc, 18, '7. REST API Reference', 'Complete Express endpoint catalog protected by JWT and role middleware.');
  autoTable(doc, {
    startY: y,
    head: [['Method', 'Endpoint', 'Access Level', 'Description']],
    body: API_ENDPOINTS.map((e) => [e.method, e.path, e.access, e.description]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 7.8 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 7, cellPadding: 1.9 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: {
      0: { cellWidth: 16, font: 'courier', fontStyle: 'bold' },
      1: { cellWidth: 52, font: 'courier' },
      2: { cellWidth: 38 },
    },
    margin: { left: 14, right: 14 },
  });

  // ---------------- PAGE 6: PROJECT STRUCTURE, ENV & SETUP ----------------
  doc.addPage();
  y = addSectionHeader(doc, 18, '8. Project Directory Structure', 'Key backend and frontend modules powering StayScape.');
  autoTable(doc, {
    startY: y,
    head: [['Path', 'Responsibility']],
    body: PROJECT_STRUCTURE.map((f) => [f.path, f.role]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 7.4, cellPadding: 2.1 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 52, font: 'courier', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });
  y = getLastTableY(doc, y + 60);

  y = addSectionHeader(doc, y, '9. Environment Variables', 'Server-side secrets configured in .env or platform Secrets (never exposed to browser).');
  autoTable(doc, {
    startY: y,
    head: [['Variable', 'Requirement', 'Purpose']],
    body: ENV_VARS.map((v) => [v.name, v.required, v.purpose]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 7.5, cellPadding: 2.3 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 46, font: 'courier', fontStyle: 'bold' }, 1: { cellWidth: 28 } },
    margin: { left: 14, right: 14 },
  });
  y = getLastTableY(doc, y + 40);

  y = addSectionHeader(doc, y, '10. Preview Role Accounts & Setup', 'Use one-click role sign-in buttons on the login page in preview mode.');
  autoTable(doc, {
    startY: y,
    head: [['Role', 'Account Email', 'Scope']],
    body: PREVIEW_ACCOUNTS.map((a) => [a.role, a.email, a.note]),
    theme: 'grid',
    headStyles: { fillColor: [30, 50, 76], textColor: [253, 252, 250], fontSize: 8 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 7.5, cellPadding: 2.2 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 32, fontStyle: 'bold' }, 1: { cellWidth: 52, font: 'courier' } },
    margin: { left: 14, right: 14 },
  });
  y = getLastTableY(doc, y + 35);

  if (y > 230) {
    doc.addPage();
    y = 20;
  }
  autoTable(doc, {
    startY: y,
    head: [['Step', 'Command / Action']],
    body: SETUP_STEPS.map((s) => [s.step, s.detail]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [253, 252, 250], fontSize: 8 },
    bodyStyles: { textColor: TEXT_DARK, fontSize: 7.8, cellPadding: 2.4 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: { 0: { cellWidth: 46, fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  // Add subtle running headers & footers to pages 2..N
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text('StayScape — Hotel Management System Documentation', 14, 10);
    doc.setDrawColor(227, 218, 203);
    doc.setLineWidth(0.2);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);
    doc.text('Confidential Project Specification · No secrets included', 14, pageHeight - 7);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
  }

  doc.save('StayScape_Project_Documentation.pdf');
}
