import logoImg from '../assets/logo.png';
import {
  HABITS,
  LEVELS,
  formatDrivePdfFilename,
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

function parseDateKeyToDate(dateKey) {
  const [y, m, d] = String(dateKey || '').split('-').map(Number);
  if (y && m && d) return new Date(y, m - 1, d);
  return new Date();
}

export async function generateSemesterPdf({
  school,
  student,
  semesterKey,
  semesterEntry,
  principalName = '',
  teacherSignName = '',
  publishedDate = toDateKey(new Date()),
  teacherOnly = false,
}) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default || autoTableMod.autoTable;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const schoolName = school?.name || 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta';
  const schoolNpsn = school?.npsn || '70062732';
  const info = getSemesterInfo(semesterKey);
  const semWord = info.semNum === 2 ? 'Genap' : 'Ganjil';
  const habits = semesterEntry?.habits || {};
  const teacherNote = (semesterEntry?.teacherNote || '').trim();
  const teacherNoteBy = (semesterEntry?.teacherNoteBy || '').trim();
  const parentNote = (semesterEntry?.parentNote || '').trim();
  const cleanPrincipal = String(principalName || '').trim();
  const cleanTeacher = String(teacherSignName || '').trim();
  const printDateText = formatPrintDateId(parseDateKeyToDate(publishedDate));

  // Kop Sekolah
  let y = 14;
  const logoDataUrl = await loadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', margin, y, 18, 18);
    } catch {
      // abaikan bila gagal memuat logo
    }
  }

  const textX = logoDataUrl ? margin + 22 : margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(11, 79, 74);
  doc.text(schoolName.toUpperCase(), textX, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.text(`NPSN ${schoolNpsn}  |  E-Laporan 7 Kebiasaan Anak Indonesia Hebat`, textX, y + 10.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(
    `LAPORAN REKAP SEMESTER ${semWord.toUpperCase()} — TAHUN AJARAN ${info.academicYear} (${info.periodText})`,
    textX,
    y + 16
  );

  y += 21;
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.25);
  doc.line(margin, y + 1.2, pageWidth - margin, y + 1.2);
  y += 5;

  // Kotak Identitas Anak
  doc.setDrawColor(156, 163, 175);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2);
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);

  const col2X = margin + contentWidth / 2 + 2;
  doc.setFont('helvetica', 'bold');
  doc.text('Nama Anak:', margin + 3, y + 6);
  doc.text('Orang Tua / Wali:', margin + 3, y + 12);
  doc.text('Kelompok / Kelas:', col2X, y + 6);
  doc.text('Periode:', col2X, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.text(String(student?.name || '-'), margin + 33, y + 6);
  doc.text(String(student?.parentName || '-'), margin + 33, y + 12);
  doc.text(String(student?.classGroup || '-'), col2X + 32, y + 6);
  doc.text(`${info.label} (${info.periodText})`, col2X + 32, y + 12);

  y += 20;

  // Tabel Rekap 7 Kebiasaan
  const rows = HABITS.map((h, idx) => {
    const tEntry = getHabitSourceEntry(habits, h.id, 'teacher');
    const tObj = LEVELS[tEntry?.level || 0] || LEVELS[0];
    const tText = tEntry?.level > 0
      ? `${tObj.label} (${tObj.code})${tEntry.note ? `\n"${tEntry.note}"` : ''}`
      : 'Belum diisi';
    if (teacherOnly) {
      return [String(idx + 1), h.name, tText];
    }
    const pEntry = getHabitSourceEntry(habits, h.id, 'parent');
    const pObj = LEVELS[pEntry?.level || 0] || LEVELS[0];
    const pText = pEntry?.level > 0
      ? `${pObj.label} (${pObj.code})${pEntry.note ? `\n"${pEntry.note}"` : ''}`
      : 'Belum diisi';
    return [String(idx + 1), h.name, tText, pText];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: teacherOnly
      ? [['No', '7 Kebiasaan Anak Indonesia Hebat', 'Capaian di Sekolah (Guru)']]
      : [['No', '7 Kebiasaan Anak Indonesia Hebat', 'Capaian di Sekolah (Guru)', 'Capaian di Rumah (Wali Murid)']],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 2.8,
      textColor: [17, 24, 39],
      lineColor: [107, 114, 128],
      lineWidth: 0.25,
      valign: 'top',
    },
    headStyles: {
      fillColor: [227, 244, 241],
      textColor: [11, 79, 74],
      fontStyle: 'bold',
    },
    columnStyles: teacherOnly
      ? {
          0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 58, fontStyle: 'bold' },
          2: { cellWidth: 112 },
        }
      : {
          0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 48, fontStyle: 'bold' },
          2: { cellWidth: 61 },
          3: { cellWidth: 61 },
        },
  });

  y = (doc.lastAutoTable?.finalY || y + 60) + 4;

  // Keterangan kode
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(55, 65, 81);
  doc.text('Keterangan: ', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.text('BB = Belum Muncul  |  MB = Mulai Muncul  |  BSH = Sering Muncul  |  BSB = Sudah Terbiasa', margin + 20, y);
  y += 4.5;

  if (teacherOnly) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(75, 85, 99);
    const noteLines = doc.splitTextToSize(
      'Catatan: Laporan ini memuat hasil pemantauan kebiasaan ananda di sekolah oleh Guru. Konfirmasi bersama orang tua/wali murid dilakukan secara langsung.',
      contentWidth
    );
    doc.text(noteLines, margin, y);
    y += noteLines.length * 3.8 + 2;
  } else {
    y += 0.5;
  }

  // Catatan Refleksi Sekolah (dan Rumah jika bukan teacherOnly)
  const schoolNoteTitle = `Catatan Refleksi Sekolah${teacherNote && teacherNoteBy ? ` (${teacherNoteBy})` : ''}`;
  const schoolNoteBody = teacherNote || 'Belum ada catatan refleksi semester dari guru.';
  const parentNoteBody = parentNote || 'Belum ada catatan refleksi semester dari wali murid.';

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: teacherOnly
      ? [[schoolNoteTitle]]
      : [[schoolNoteTitle, 'Catatan Refleksi Orang Tua / Wali']],
    body: teacherOnly ? [[schoolNoteBody]] : [[schoolNoteBody, parentNoteBody]],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.8,
      cellPadding: 3,
      textColor: [17, 24, 39],
      lineColor: [107, 114, 128],
      lineWidth: 0.25,
      minCellHeight: 16,
    },
    headStyles: {
      fillColor: [243, 244, 246],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
    },
    columnStyles: teacherOnly
      ? { 0: { cellWidth: contentWidth } }
      : {
          0: { cellWidth: contentWidth / 2 },
          1: { cellWidth: contentWidth / 2 },
        },
  });

  y = (doc.lastAutoTable?.finalY || y + 25) + 10;

  const leftCenterX = margin + contentWidth * 0.25;
  const rightCenterX = margin + contentWidth * 0.75;
  const midCenterX = margin + contentWidth * 0.5;
  const teacherDisplay = cleanTeacher || '( .................................... )';
  const principalDisplay = cleanPrincipal || '( .................................... )';

  if (teacherOnly) {
    // Cek ruang halaman untuk blok 2 tanda tangan sejajar (butuh ~42 mm)
    if (y + 42 > pageHeight - 12) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 24, 39);

    // Kiri: Mengetahui, Kepala Sekolah | Kanan: Sindangkerta, tanggal + Guru Kelas
    doc.text('Mengetahui,', leftCenterX, y, { align: 'center' });
    doc.text(`Sindangkerta, ${printDateText}`, rightCenterX, y, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.text('Kepala Sekolah', leftCenterX, y + 5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.text(`Guru Kelas ${student?.classGroup || ''}`.trim(), rightCenterX, y + 5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    const schoolLines = doc.splitTextToSize(schoolName, contentWidth * 0.46);
    doc.text(schoolLines, leftCenterX, y + 10, { align: 'center' });

    const signLineY = y + Math.max(28, 12 + schoolLines.length * 4.5 + 14);
    doc.text(principalDisplay, leftCenterX, signLineY, { align: 'center' });
    if (cleanPrincipal) {
      const w = doc.getTextWidth(principalDisplay);
      doc.line(leftCenterX - w / 2, signLineY + 1, leftCenterX + w / 2, signLineY + 1);
    }

    doc.text(teacherDisplay, rightCenterX, signLineY, { align: 'center' });
    if (cleanTeacher) {
      const w = doc.getTextWidth(teacherDisplay);
      doc.line(rightCenterX - w / 2, signLineY + 1, rightCenterX + w / 2, signLineY + 1);
    }
  } else {
    // Cek ruang halaman untuk blok 3 tanda tangan (butuh ~66 mm)
    if (y + 66 > pageHeight - 12) {
      doc.addPage();
      y = 20;
    }

    // Blok 3 Tanda Tangan Resmi (Orang Tua/Wali, Guru yang Mengisi, Kepala Sekolah)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 24, 39);

    // Baris 1: Wali (kiri) & Guru Kelas (kanan)
    doc.text(`Sindangkerta, ${printDateText}`, rightCenterX, y, { align: 'center' });
    doc.text('Orang Tua / Wali Murid', leftCenterX, y + 5, { align: 'center' });
    doc.text(`Guru Kelas ${student?.classGroup || ''}`.trim(), rightCenterX, y + 5, { align: 'center' });

    const signLineY = y + 24;
    const parentDisplay = String(student?.parentName || '( .................................... )');

    doc.setFont('helvetica', 'bold');
    doc.text(parentDisplay, leftCenterX, signLineY, { align: 'center' });
    if (student?.parentName) {
      const w = doc.getTextWidth(parentDisplay);
      doc.line(leftCenterX - w / 2, signLineY + 1, leftCenterX + w / 2, signLineY + 1);
    }

    doc.text(teacherDisplay, rightCenterX, signLineY, { align: 'center' });
    if (cleanTeacher) {
      const w = doc.getTextWidth(teacherDisplay);
      doc.line(rightCenterX - w / 2, signLineY + 1, rightCenterX + w / 2, signLineY + 1);
    }

    // Baris 2: Mengetahui, Kepala Sekolah TK IT Ar-Rahman Al-Ikhlas Sindangkerta
    const principalY = signLineY + 11;
    doc.setFont('helvetica', 'normal');
    doc.text('Mengetahui,', midCenterX, principalY, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text('Kepala Sekolah', midCenterX, principalY + 5, { align: 'center' });
    doc.text(schoolName, midCenterX, principalY + 10, { align: 'center' });

    const principalNameY = principalY + 30;
    doc.text(principalDisplay, midCenterX, principalNameY, { align: 'center' });
    if (cleanPrincipal) {
      const w = doc.getTextWidth(principalDisplay);
      doc.line(midCenterX - w / 2, principalNameY + 1, midCenterX + w / 2, principalNameY + 1);
    }
  }

  const fileName = formatDrivePdfFilename(student?.name, publishedDate);
  const dataUri = doc.output('datauristring');
  const pdfBase64 = dataUri.split(',')[1] || '';
  const blob = doc.output('blob');

  return {
    fileName,
    publishedDate,
    pdfBase64,
    blob,
    download: () => doc.save(fileName),
  };
}
