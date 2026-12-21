import logoImg from '../assets/logo.png';
import {
  HABITS,
  formatPrintDateId,
  getHabitSourceEntry,
  getSemesterInfo,
  toDateKey,
} from '../data/habits';

let cachedLogoDataUrl = null;

async function loadLogoDataUrl() {
  if (cachedLogoDataUrl !== null) return cachedLogoDataUrl;
  try {
    const resp = await fetch(logoImg);
    const blob = await resp.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    cachedLogoDataUrl = '';
    return '';
  }
}

function formatNowTimeId(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${formatPrintDateId(date)}, ${hh}.${mm} WIB`;
}

function slugifyFileSegment(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/[^A-Za-z0-9_-]/g, '');
}

export function buildSemesterTrackingData({ students = [], semesterReports = {}, semesterKey }) {
  const info = getSemesterInfo(semesterKey);
  const sortedStudents = [...students].sort((a, b) => {
    const clsCmp = String(a?.classGroup || '').localeCompare(String(b?.classGroup || ''), 'id');
    if (clsCmp !== 0) return clsCmp;
    return String(a?.name || '').localeCompare(String(b?.name || ''), 'id');
  });

  const rows = sortedStudents.map((s, idx) => {
    const entry = semesterReports?.[s.id]?.[semesterKey] || null;
    const habits = entry?.habits || {};
    const teacherMissing = [];
    const parentMissing = [];

    for (const h of HABITS) {
      const tLvl = getHabitSourceEntry(habits, h.id, 'teacher')?.level || 0;
      const pLvl = getHabitSourceEntry(habits, h.id, 'parent')?.level || 0;
      if (tLvl <= 0) teacherMissing.push(h.name);
      if (pLvl <= 0) parentMissing.push(h.name);
    }

    const teacherFilled = HABITS.length - teacherMissing.length;
    const parentFilled = HABITS.length - parentMissing.length;
    const teacherComplete = teacherFilled === HABITS.length;
    const parentComplete = parentFilled === HABITS.length;
    const bothComplete = teacherComplete && parentComplete;

    const teacherStatus = teacherComplete
      ? 'Lengkap'
      : teacherFilled > 0
      ? 'Sebagian'
      : 'Belum';
    const parentStatus = parentComplete
      ? 'Lengkap'
      : parentFilled > 0
      ? 'Sebagian'
      : 'Belum';

    let overallStatus = 'Lengkap';
    let shortIssue = 'Lengkap';
    if (!teacherComplete && !parentComplete) {
      overallStatus = 'Sekolah & Rumah Belum';
      shortIssue = 'Belum: Sekolah & Rumah';
    } else if (!parentComplete) {
      overallStatus = 'Rumah (Wali) Belum';
      shortIssue = 'Belum: Rumah (Wali)';
    } else if (!teacherComplete) {
      overallStatus = 'Sekolah (Guru) Belum';
      shortIssue = 'Belum: Sekolah (Guru)';
    }

    const driveArchived = Boolean(entry?.driveArchive?.fileId || entry?.driveArchive?.fileUrl);

    return {
      no: idx + 1,
      student: s,
      teacherFilled,
      parentFilled,
      teacherMissing,
      parentMissing,
      teacherComplete,
      parentComplete,
      bothComplete,
      teacherStatus,
      parentStatus,
      overallStatus,
      shortIssue,
      driveArchived,
    };
  });

  const total = rows.length;
  const bothCompleteList = rows.filter((r) => r.bothComplete);
  const teacherIncompleteList = rows.filter((r) => !r.teacherComplete);
  const parentIncompleteList = rows.filter((r) => !r.parentComplete);
  const anyIncompleteList = rows.filter((r) => !r.bothComplete);
  const bothIncompleteCount = rows.filter((r) => !r.teacherComplete && !r.parentComplete).length;
  const onlyParentIncompleteCount = rows.filter((r) => r.teacherComplete && !r.parentComplete).length;
  const onlyTeacherIncompleteCount = rows.filter((r) => !r.teacherComplete && r.parentComplete).length;

  return {
    info,
    rows,
    total,
    bothCompleteCount: bothCompleteList.length,
    anyIncompleteCount: anyIncompleteList.length,
    teacherCompleteCount: total - teacherIncompleteList.length,
    teacherIncompleteCount: teacherIncompleteList.length,
    parentCompleteCount: total - parentIncompleteList.length,
    parentIncompleteCount: parentIncompleteList.length,
    bothIncompleteCount,
    onlyParentIncompleteCount,
    onlyTeacherIncompleteCount,
    bothCompleteList,
    teacherIncompleteList,
    parentIncompleteList,
    anyIncompleteList,
  };
}

export function buildSemesterTrackingFilename({
  semesterKey,
  scopeLabel = 'SemuaKelas',
  ext = 'pdf',
  now = new Date(),
}) {
  const semSlug = String(semesterKey || 'Semester').replace(/[^\w-]+/g, '-');
  const scopeSlug = slugifyFileSegment(scopeLabel) || 'SemuaKelas';
  const dateStr = toDateKey(now);
  return `Rekap_Tracking_${semSlug}_${scopeSlug}_${dateStr}.${ext}`;
}

export function buildSemesterTrackingWhatsAppText({
  school,
  students,
  semesterReports,
  semesterKey,
  scopeLabel = 'Semua Kelas',
  now = new Date(),
}) {
  const data = buildSemesterTrackingData({ students, semesterReports, semesterKey });
  const schoolName = school?.name || 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta';
  const semWord = data.info.semNum === 2 ? 'Genap' : 'Ganjil';
  const showClassInItem = scopeLabel === 'Semua Kelas';

  const lines = [
    `*REKAP PENGISIAN 7 KEBIASAAN ANAK INDONESIA HEBAT*`,
    `${schoolName}`,
    `Semester ${data.info.semNum} (${semWord}) TA ${data.info.academicYear} · ${scopeLabel}`,
    `Diperbarui: ${formatNowTimeId(now)}`,
    ``,
    `*Ringkasan (${data.total} Anak):*`,
    `• Lengkap (Sekolah & Rumah): ${data.bothCompleteCount} anak`,
    `• Belum Lengkap Rumah (Wali): ${data.parentIncompleteCount} anak`,
    `• Belum Lengkap Sekolah (Guru): ${data.teacherIncompleteCount} anak`,
  ];

  if (data.parentIncompleteList.length > 0) {
    lines.push(``);
    lines.push(`*Belum Lengkap Pengisian Rumah / Wali Murid (${data.parentIncompleteList.length} anak):*`);
    data.parentIncompleteList.forEach((item, i) => {
      const cls = showClassInItem && item.student.classGroup ? ` (${item.student.classGroup})` : '';
      const statusText =
        item.parentFilled === 0 ? 'Belum isi (0/7)' : `Sebagian (${item.parentFilled}/7)`;
      lines.push(`${i + 1}. ${item.student.name}${cls} — ${statusText}`);
    });
  } else {
    lines.push(``);
    lines.push(`Alhamdulillah, pengisian *Rumah (Wali Murid)* sudah lengkap semua (${data.total}/${data.total}).`);
  }

  if (data.teacherIncompleteList.length > 0) {
    lines.push(``);
    lines.push(`*Belum Lengkap Penilaian Sekolah / Guru (${data.teacherIncompleteList.length} anak):*`);
    data.teacherIncompleteList.forEach((item, i) => {
      const cls = showClassInItem && item.student.classGroup ? ` (${item.student.classGroup})` : '';
      const statusText =
        item.teacherFilled === 0 ? 'Belum isi (0/7)' : `Sebagian (${item.teacherFilled}/7)`;
      lines.push(`${i + 1}. ${item.student.name}${cls} — ${statusText}`);
    });
  }

  if (data.bothCompleteList.length > 0) {
    lines.push(``);
    lines.push(`*Sudah Lengkap Sekolah & Rumah (${data.bothCompleteList.length} anak):*`);
    data.bothCompleteList.forEach((item, i) => {
      const cls = showClassInItem && item.student.classGroup ? ` (${item.student.classGroup})` : '';
      lines.push(`${i + 1}. ${item.student.name}${cls}`);
    });
  }

  return lines.join('\n');
}

export function downloadSemesterTrackingCsv({
  students,
  semesterReports,
  semesterKey,
  scopeLabel = 'Semua Kelas',
  now = new Date(),
}) {
  const data = buildSemesterTrackingData({ students, semesterReports, semesterKey });
  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const header = [
    'No',
    'Nama Anak',
    'Kelas',
    'Nama Orang Tua / Wali',
    'No HP Wali',
    'Status Sekolah (Guru)',
    'Terisi Sekolah',
    'Belum Diisi Sekolah',
    'Status Rumah (Wali)',
    'Terisi Rumah',
    'Belum Diisi Rumah',
    'Status Keseluruhan',
    'Arsip Google Drive',
  ];

  const csvRows = [header.map(escape).join(',')];
  for (const r of data.rows) {
    csvRows.push(
      [
        r.no,
        r.student.name,
        r.student.classGroup || '-',
        r.student.parentName || '-',
        r.student.phone || '-',
        r.teacherStatus,
        `${r.teacherFilled}/7`,
        r.teacherMissing.length ? r.teacherMissing.join('; ') : '-',
        r.parentStatus,
        `${r.parentFilled}/7`,
        r.parentMissing.length ? r.parentMissing.join('; ') : '-',
        r.overallStatus,
        r.driveArchived ? 'Sudah Diarsipkan' : 'Belum',
      ]
        .map(escape)
        .join(',')
    );
  }

  const fileName = buildSemesterTrackingFilename({
    semesterKey,
    scopeLabel,
    ext: 'csv',
    now,
  });
  const blob = new Blob([`\uFEFF${csvRows.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return { fileName, data };
}

export async function generateSemesterTrackingPdf({
  school,
  students,
  semesterReports,
  semesterKey,
  scopeLabel = 'Semua Kelas',
  now = new Date(),
}) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default || autoTableMod.autoTable;

  const data = buildSemesterTrackingData({ students, semesterReports, semesterKey });
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const schoolName = school?.name || 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta';
  const schoolNpsn = school?.npsn || '70062732';
  const semWord = data.info.semNum === 2 ? 'Genap' : 'Ganjil';
  const updatedText = formatNowTimeId(now);

  // Kop Sekolah Ringkas
  let y = 13;
  const logoDataUrl = await loadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', margin, y, 16, 16);
    } catch {
      // abaikan bila gagal memuat logo
    }
  }

  const textX = logoDataUrl ? margin + 20 : margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(11, 79, 74);
  doc.text(schoolName.toUpperCase(), textX, y + 4.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text('REKAP TRACKING PENGISIAN 7 KEBIASAAN ANAK INDONESIA HEBAT', textX, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.text(
    `NPSN ${schoolNpsn}  |  Semester ${data.info.semNum} (${semWord}) TA ${data.info.academicYear}  |  Kelompok: ${scopeLabel}  |  Diperbarui: ${updatedText}`,
    textX,
    y + 14.8
  );

  y += 19;
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.2);
  doc.line(margin, y + 1.1, pageWidth - margin, y + 1.1);
  y += 5;

  // 4 Kartu KPI Ringkasan
  const cardGap = 3.5;
  const cardW = (contentWidth - cardGap * 3) / 4;
  const cardH = 19;
  const kpis = [
    {
      label: 'Total Siswa',
      value: `${data.total} anak`,
      sub: scopeLabel,
      bg: [241, 245, 249],
      border: [148, 163, 184],
      fg: [15, 23, 42],
    },
    {
      label: 'Sudah Lengkap',
      value: `${data.bothCompleteCount} anak`,
      sub: 'Sekolah & Rumah 7/7',
      bg: [236, 253, 245],
      border: [16, 185, 129],
      fg: [6, 95, 70],
    },
    {
      label: 'Belum Rumah',
      value: `${data.parentIncompleteCount} anak`,
      sub: 'Wali Murid < 7/7',
      bg: data.parentIncompleteCount > 0 ? [254, 242, 242] : [236, 253, 245],
      border: data.parentIncompleteCount > 0 ? [239, 68, 68] : [16, 185, 129],
      fg: data.parentIncompleteCount > 0 ? [153, 27, 27] : [6, 95, 70],
    },
    {
      label: 'Belum Sekolah',
      value: `${data.teacherIncompleteCount} anak`,
      sub: 'Guru Kelas < 7/7',
      bg: data.teacherIncompleteCount > 0 ? [255, 251, 235] : [236, 253, 245],
      border: data.teacherIncompleteCount > 0 ? [245, 158, 11] : [16, 185, 129],
      fg: data.teacherIncompleteCount > 0 ? [146, 64, 14] : [6, 95, 70],
    },
  ];

  kpis.forEach((k, idx) => {
    const cx = margin + idx * (cardW + cardGap);
    doc.setFillColor(...k.bg);
    doc.setDrawColor(...k.border);
    doc.setLineWidth(0.35);
    doc.roundedRect(cx, y, cardW, cardH, 2.2, 2.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(71, 85, 105);
    doc.text(k.label, cx + 3, y + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...k.fg);
    doc.text(k.value, cx + 3, y + 11.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(75, 85, 99);
    doc.text(k.sub, cx + 3, y + 16.4);
  });

  y += cardH + 5;

  // Tabel Tracking Per Anak
  const tableBody = data.rows.map((r) => [
    String(r.no),
    r.student.name || '-',
    r.student.classGroup || '-',
    r.student.parentName || '-',
    `${r.teacherStatus} (${r.teacherFilled}/7)`,
    `${r.parentStatus} (${r.parentFilled}/7)`,
    r.shortIssue,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, top: 15, bottom: 16 },
    head: [['No', 'Nama Anak', 'Kelas', 'Wali Murid', 'Sekolah (Guru)', 'Rumah (Wali)', 'Keterangan']],
    body: tableBody.length > 0 ? tableBody : [['-', 'Belum ada data siswa aktif', '-', '-', '-', '-', '-']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.3,
      textColor: [17, 24, 39],
      lineColor: [156, 163, 175],
      lineWidth: 0.22,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.3,
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 36, fontStyle: 'bold' },
      2: { cellWidth: 14, halign: 'center' },
      3: { cellWidth: 31 },
      4: { cellWidth: 27, halign: 'center' },
      5: { cellWidth: 27, halign: 'center' },
      6: { cellWidth: 38 },
    },
    didParseCell: (hookData) => {
      if (hookData.section !== 'body') return;
      const rowData = data.rows[hookData.row.index];
      if (!rowData) return;

      const applyStatusStyle = (filled) => {
        if (filled === 7) {
          hookData.cell.styles.fillColor = [236, 253, 245];
          hookData.cell.styles.textColor = [6, 95, 70];
          hookData.cell.styles.fontStyle = 'bold';
        } else if (filled > 0) {
          hookData.cell.styles.fillColor = [254, 243, 199];
          hookData.cell.styles.textColor = [146, 64, 14];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.fillColor = [254, 226, 226];
          hookData.cell.styles.textColor = [153, 27, 27];
          hookData.cell.styles.fontStyle = 'bold';
        }
      };

      if (hookData.column.index === 4) {
        applyStatusStyle(rowData.teacherFilled);
      } else if (hookData.column.index === 5) {
        applyStatusStyle(rowData.parentFilled);
      } else if (hookData.column.index === 6) {
        if (rowData.bothComplete) {
          hookData.cell.styles.fillColor = [236, 253, 245];
          hookData.cell.styles.textColor = [6, 95, 70];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.fillColor = [255, 247, 237];
          hookData.cell.styles.textColor = [154, 52, 18];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  y = (doc.lastAutoTable?.finalY || y + 40) + 6;

  // Ringkasan Cepat Siapa Saja yang Belum Lengkap (agar mudah langsung dibaca guru & wali)
  if (data.anyIncompleteCount > 0) {
    const showClass = scopeLabel === 'Semua Kelas';
    const blocks = [];
    if (data.parentIncompleteList.length > 0) {
      const itemsText = data.parentIncompleteList
        .map((r, i) => {
          const cls = showClass && r.student.classGroup ? ` [${r.student.classGroup}]` : '';
          return `${i + 1}. ${r.student.name}${cls} (${r.parentFilled}/7)`;
        })
        .join('   ·   ');
      blocks.push({
        title: `Daftar Belum Lengkap Bagian Rumah / Wali Murid (${data.parentIncompleteList.length} anak):`,
        body: itemsText,
        accent: [153, 27, 27],
        bg: [254, 242, 242],
        border: [252, 165, 165],
      });
    }
    if (data.teacherIncompleteList.length > 0) {
      const itemsText = data.teacherIncompleteList
        .map((r, i) => {
          const cls = showClass && r.student.classGroup ? ` [${r.student.classGroup}]` : '';
          return `${i + 1}. ${r.student.name}${cls} (${r.teacherFilled}/7)`;
        })
        .join('   ·   ');
      blocks.push({
        title: `Daftar Belum Lengkap Bagian Sekolah / Guru (${data.teacherIncompleteList.length} anak):`,
        body: itemsText,
        accent: [146, 64, 14],
        bg: [255, 251, 235],
        border: [252, 211, 77],
      });
    }

    for (const blk of blocks) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const bodyLines = doc.splitTextToSize(blk.body, contentWidth - 8);
      const boxH = 9.5 + bodyLines.length * 3.9 + 3;

      if (y + boxH > pageHeight - 15) {
        doc.addPage();
        y = 16;
      }

      doc.setFillColor(...blk.bg);
      doc.setDrawColor(...blk.border);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentWidth, boxH, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...blk.accent);
      doc.text(blk.title, margin + 4, y + 5.6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(31, 41, 55);
      doc.text(bodyLines, margin + 4, y + 10.2);

      y += boxH + 4;
    }
  } else if (data.total > 0) {
    if (y + 14 > pageHeight - 15) {
      doc.addPage();
      y = 16;
    }
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(6, 95, 70);
    doc.text(
      `Alhamdulillah, seluruh ${data.total} anak telah melengkapi pengisian Sekolah (Guru) dan Rumah (Wali Murid).`,
      margin + 4,
      y + 7.5
    );
  }

  // Footer nomor halaman pada setiap halaman
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `E-Laporan 7 Kebiasaan Anak Indonesia Hebat — ${schoolName}`,
      margin,
      pageHeight - 8
    );
    doc.text(`Halaman ${p} dari ${pageCount}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  const fileName = buildSemesterTrackingFilename({
    semesterKey,
    scopeLabel,
    ext: 'pdf',
    now,
  });
  const dataUri = doc.output('datauristring');
  const pdfBase64 = dataUri.split(',')[1] || '';

  return {
    fileName,
    pdfBase64,
    data,
    download: () => doc.save(fileName),
  };
}
