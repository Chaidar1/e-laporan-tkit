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

async function preparePdfImage(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });
    const width = img.naturalWidth || img.width || 4;
    const height = img.naturalHeight || img.height || 3;

    const isPng = /^data:image\/png;base64,/i.test(dataUrl);
    const isJpeg = /^data:image\/jpe?g;base64,/i.test(dataUrl);
    if (isPng || isJpeg) {
      return { dataUrl, format: isPng ? 'PNG' : 'JPEG', width, height };
    }

    // Konversi WebP/format lain ke JPEG lewat canvas agar 100% kompatibel dengan jsPDF
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.82),
      format: 'JPEG',
      width,
      height,
    };
  } catch {
    return null;
  }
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
    // Cek ruang halaman untuk blok 2 tanda tangan sejajar (butuh ~46 mm)
    if (y + 46 > pageHeight - 12) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 24, 39);

    // Kiri: Guru Kelas | Kanan: Sindangkerta, tanggal + Mengetahui, Kepala Sekolah
    doc.text(`Sindangkerta, ${printDateText}`, rightCenterX, y, { align: 'center' });
    doc.text(`Guru Kelas ${student?.classGroup || ''}`.trim(), leftCenterX, y + 5, { align: 'center' });
    doc.text('Mengetahui,', rightCenterX, y + 5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.text('Kepala Sekolah', rightCenterX, y + 10, { align: 'center' });
    const schoolLines = doc.splitTextToSize(schoolName, contentWidth * 0.46);
    doc.text(schoolLines, rightCenterX, y + 15, { align: 'center' });

    const signLineY = y + Math.max(34, 15 + schoolLines.length * 4.5 + 16);
    doc.text(teacherDisplay, leftCenterX, signLineY, { align: 'center' });
    if (cleanTeacher) {
      const w = doc.getTextWidth(teacherDisplay);
      doc.line(leftCenterX - w / 2, signLineY + 1, leftCenterX + w / 2, signLineY + 1);
    }

    doc.text(principalDisplay, rightCenterX, signLineY, { align: 'center' });
    if (cleanPrincipal) {
      const w = doc.getTextWidth(principalDisplay);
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

  // Halaman 2+ Lampiran Dokumentasi Kegiatan Semester (muncul otomatis HANYA bila ada foto)
  const teacherDocPhotos = (Array.isArray(semesterEntry?.teacherPhotos)
    ? semesterEntry.teacherPhotos
    : []
  )
    .filter((p) => p?.dataUrl)
    .map((p) => ({
      ...p,
      sourceLabel: 'Dokumentasi Sekolah',
      sourceKey: 'teacher',
    }));

  const parentDocPhotos = (
    !teacherOnly && Array.isArray(semesterEntry?.parentPhotos) ? semesterEntry.parentPhotos : []
  )
    .filter((p) => p?.dataUrl)
    .map((p) => ({
      ...p,
      sourceLabel: 'Dokumentasi Rumah',
      sourceKey: 'parent',
    }));

  // Susun halaman lampiran:
  // - Total <= 8 foto: muat utuh dalam 1 halaman (Halaman 2) dengan grid adaptif (hingga 4x2 = 8 foto)
  // - Total > 8 foto (mis. 7 Sekolah + 4 Rumah): pisahkan rapi per sumber (Halaman 2 Sekolah, Halaman 3 Rumah)
  const photoPages = [];
  if (teacherDocPhotos.length + parentDocPhotos.length > 0) {
    if (teacherDocPhotos.length + parentDocPhotos.length <= 8) {
      photoPages.push({
        title: `LAMPIRAN DOKUMENTASI KEGIATAN — SEMESTER ${semWord.toUpperCase()} TA ${info.academicYear}`,
        photos: [...teacherDocPhotos, ...parentDocPhotos],
      });
    } else {
      if (teacherDocPhotos.length > 0) {
        photoPages.push({
          title: `LAMPIRAN DOKUMENTASI SEKOLAH — SEMESTER ${semWord.toUpperCase()} TA ${info.academicYear}`,
          photos: teacherDocPhotos,
        });
      }
      if (parentDocPhotos.length > 0) {
        photoPages.push({
          title: `LAMPIRAN DOKUMENTASI RUMAH — SEMESTER ${semWord.toUpperCase()} TA ${info.academicYear}`,
          photos: parentDocPhotos,
        });
      }
    }
  }

  for (const pageSpec of photoPages) {
    const pagePhotos = pageSpec.photos;
    const count = pagePhotos.length;

    // Grid adaptif per halaman (maks 8 foto = 4 baris x 2 kolom di 1 halaman A4)
    const layout =
      count <= 4
        ? { colGap: 6, rowGap: 8, imgPad: 2.5, imgBoxH: 68, cardH: 88, badgeFs: 8.2, capFs: 8.2, capStep: 4.0 }
        : count <= 6
        ? { colGap: 6, rowGap: 6, imgPad: 2.2, imgBoxH: 57, cardH: 76, badgeFs: 8.0, capFs: 8.0, capStep: 3.8 }
        : { colGap: 5, rowGap: 4.5, imgPad: 2.0, imgBoxH: 44, cardH: 60, badgeFs: 7.6, capFs: 7.5, capStep: 3.4 };

    doc.addPage();
    let ay = 14.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.2);
    doc.setTextColor(11, 79, 74);
    doc.text(pageSpec.title, margin, ay);
    ay += 4.8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(55, 65, 81);
    doc.text(
      `${schoolName}  |  Nama Anak: ${student?.name || '-'} (${student?.classGroup || '-'})`,
      margin,
      ay
    );
    ay += 3.2;
    doc.setDrawColor(15, 118, 110);
    doc.setLineWidth(0.6);
    doc.line(margin, ay, pageWidth - margin, ay);
    const gridStartY = ay + 5;

    const cardW = (contentWidth - layout.colGap) / 2;
    const imgBoxW = cardW - layout.imgPad * 2;

    for (let i = 0; i < count; i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const isLoneLastCard = count % 2 === 1 && i === count - 1;
      const cardX = isLoneLastCard
        ? margin + (contentWidth - cardW) / 2
        : margin + col * (cardW + layout.colGap);
      const cardY = gridStartY + row * (layout.cardH + layout.rowGap);

      // Bingkai kartu foto
      doc.setDrawColor(209, 213, 219);
      doc.setLineWidth(0.3);
      doc.roundedRect(cardX, cardY, cardW, layout.cardH, 2.2, 2.2);

      // Latar area gambar
      doc.setFillColor(248, 250, 252);
      doc.rect(cardX + layout.imgPad, cardY + layout.imgPad, imgBoxW, layout.imgBoxH, 'F');

      const prepared = await preparePdfImage(pagePhotos[i].dataUrl);
      if (prepared) {
        const ratio = Math.min(imgBoxW / prepared.width, layout.imgBoxH / prepared.height);
        const drawW = prepared.width * ratio;
        const drawH = prepared.height * ratio;
        const drawX = cardX + layout.imgPad + (imgBoxW - drawW) / 2;
        const drawY = cardY + layout.imgPad + (layout.imgBoxH - drawH) / 2;
        try {
          doc.addImage(prepared.dataUrl, prepared.format, drawX, drawY, drawW, drawH);
        } catch {
          // abaikan bila gambar gagal dirender
        }
      }

      // Badge sumber & keterangan foto
      const isParentPhoto = pagePhotos[i].sourceKey === 'parent';
      const captionY = cardY + layout.imgPad + layout.imgBoxH + 4.2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(layout.badgeFs);
      doc.setTextColor(isParentPhoto ? 154 : 11, isParentPhoto ? 52 : 79, isParentPhoto ? 18 : 74);
      doc.text(pagePhotos[i].sourceLabel, cardX + layout.imgPad, captionY);

      const captionText = (pagePhotos[i].caption || '').trim();
      if (captionText) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(layout.capFs);
        doc.setTextColor(31, 41, 55);
        const lines = doc.splitTextToSize(captionText, imgBoxW).slice(0, 2);
        doc.text(lines, cardX + layout.imgPad, captionY + layout.capStep);
      }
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
