import logoImg from '../assets/logo.png';
import { HABITS, LEVELS, formatPrintDateId } from '../data/habits';

let cachedGuideLogo = null;

async function loadLogoDataUrl() {
  if (cachedGuideLogo !== null) return cachedGuideLogo;
  try {
    const resp = await fetch(logoImg);
    const blob = await resp.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    cachedGuideLogo = dataUrl;
    return dataUrl;
  } catch {
    cachedGuideLogo = '';
    return '';
  }
}

const APP_URL = 'https://e-laporan-anak.vercel.app';

const TEACHER_GUIDE_SECTIONS = [
  {
    title: '1. Cara Masuk & Pasang Aplikasi di HP (PWA)',
    bullets: [
      `Buka alamat ${APP_URL} melalui Chrome/Edge (Android/Laptop) atau Safari (iPhone/iPad).`,
      'Pilih peran "Guru", lalu masukkan Nomor HP dan PIN 6 angka yang terdaftar dari Admin Sekolah.',
      'Guru Kelas otomatis melihat daftar murid sesuai kelasnya (TK A atau TK B), sedangkan Kepala Sekolah dapat melihat seluruh murid TK A & TK B dilengkapi filter kelas.',
      'Agar praktis seperti aplikasi biasa tanpa download APK: ketuk "Pasang ke Layar Utama" di halaman masuk/pengaturan (di iPhone/iPad: ketuk tombol Bagikan / Share -> Tambahkan ke Layar Utama).',
    ],
  },
  {
    title: '2. Pengisian Rekap Semester (Cukup 1 Kali per Semester)',
    bullets: [
      'Di halaman Beranda, ketuk tombol "Rekap Semester" di bagian atas lalu pastikan periode semester sudah sesuai (mis. Semester 1 Ganjil TA 2026/2027).',
      'Ketuk nama anak satu per satu, lalu pilih capaian BB, MB, BSH, atau BSB untuk ke-7 kebiasaan anak di sekolah (dapat juga mengetuk "Isi Otomatis dari Harian" jika sebelumnya sudah ada data harian).',
      'Tulis atau diktekan Catatan Refleksi Sekolah untuk ananda (tersedia tombol Dikte Suara dan Template Apresiasi).',
      'Opsional — Foto Dokumentasi Sekolah: ketuk "Tambah Foto Dokumentasi" (maksimal 7 foto, pas untuk 1 foto per kebiasaan) atau "Ambil dari Foto Harian", lalu beri keterangan singkat. Foto dikompresi otomatis agar ringan.',
      'Ketuk "Simpan Rekap Semester" untuk menyimpan seluruh capaian, refleksi, dan foto dokumentasi.',
    ],
  },
  {
    title: '3. Pengisian Input Harian & Tanda "Perlu Perhatian"',
    bullets: [
      'Pada mode "Input Harian" di Beranda, pilih anak untuk mengisi 7 kebiasaan satu per satu per tanggal. Penilaian Guru tersimpan terpisah sehingga tidak menimpa Catatan Rumah Wali Murid.',
      'Bila ada anak yang perlu pendampingan khusus, ketuk ikon tanda seru (!) di sisi kanan kartu anak atau di header input untuk menandai / melepas status "Perlu Perhatian" (bisa disaring lewat filter Perlu Perhatian).',
      'Foto bukti harian dikompresi otomatis di HP sebelum dikirim sehingga tetap lancar walau sinyal lemah.',
    ],
  },
  {
    title: '4. Unduh PDF, Cetak, Arsip Google Drive, & Konfirmasi Wali',
    bullets: [
      'Pada tab Laporan (Harian, Pekanan, Bulanan dengan pemilih bulan langsung, maupun Semester), ketuk tombol Unduh PDF, Cetak, atau Simpan ke Google Drive.',
      'Untuk mengarsipkan seluruh anak sekaligus di akhir semester, buka Beranda -> mode "Rekap Semester" -> ketuk "Arsipkan Semua ke Drive". File otomatis tersimpan rapi di folder Semester -> Data Anak Kelas A/B -> NamaAnak_TanggalTerbit.pdf.',
      'Jika ada foto dokumentasi semester, PDF otomatis menambahkan Halaman 2 "Lampiran Dokumentasi Kegiatan" dengan grid adaptif hingga 8 foto dalam 1 halaman A4.',
      'Apabila Penilaian Sekolah (Guru) sudah 7/7 namun Wali Murid belum mengisi Catatan Rumah, akan muncul dialog validasi dengan 2 pilihan + tombol tutup (X):',
      '  a) "Batal, Konfirmasi Ulang": langsung menghubungi wali melalui WhatsApp atau Pesan Aplikasi dengan draf pesan pengingat siap kirim.',
      '  b) "Sudah Konfirmasi": melanjutkan Cetak / Unduh PDF / Arsip Drive dalam format khusus penilaian Guru saja (tanpa kolom & tanda tangan orang tua; tanda tangan Guru di kiri dan Kepala Sekolah di kanan).',
    ],
  },
  {
    title: '5. Pesan Dua Arah, Aksesibilitas UDL, & Keamanan PIN',
    bullets: [
      'Gunakan tab "Pesan" untuk berkomunikasi dengan wali murid lewat teks, dikte suara, maupun Pesan Suara (Voice Note).',
      'Ketuk ikon Speaker di setiap halaman agar karakter pemandu membacakan isi layar. Atur ukuran huruf, tema Terang/Gelap/Kontras Tinggi, dan bahasa (Indonesia / Basa Sunda) di Pengaturan -> Tampilan & Aksesibilitas (UDL).',
      'Ganti PIN pribadi kapan saja di menu Pengaturan -> Ubah PIN Masuk (6 Angka). Jika lupa PIN lama, hubungi Admin Sekolah untuk reset PIN.',
    ],
  },
];

const PARENT_GUIDE_SECTIONS = [
  {
    title: '1. Cara Masuk & Pasang Aplikasi di HP (Tanpa APK)',
    bullets: [
      `Buka alamat ${APP_URL} melalui browser HP (Chrome/Edge di Android atau Safari di iPhone/iPad).`,
      'Pilih peran "Wali Murid", lalu masukkan Nomor HP dan PIN 6 angka yang diberikan sekolah, kemudian ketuk "Masuk".',
      'Supaya mudah dibuka sehari-hari seperti aplikasi biasa: ketuk "Pasang ke Layar Utama" di halaman masuk atau menu Profil (di iPhone/iPad: ketuk tombol Bagikan / Share -> pilih "Tambahkan ke Layar Utama" -> Tambah).',
      'Selama tidak menekan "Keluar dari Akun", Ayah/Bunda tidak perlu login ulang setiap hari.',
    ],
  },
  {
    title: '2. Cara Mengisi Rekap Semester (Cukup 1 Kali per Semester)',
    bullets: [
      'Buka menu "Laporan" di bagian bawah layar, lalu pilih tab "Semester".',
      'Pastikan periode yang tampil sesuai (mis. Semester 1 Ganjil TA 2026/2027), lalu ketuk tombol "Isi Rekap Rumah".',
      'Pilih capaian ananda di rumah untuk ke-7 kebiasaan (BB, MB, BSH, atau BSB). Jika Ayah/Bunda sebelumnya pernah mengisi harian, tersedia tombol bantu untuk mengisi otomatis dari catatan harian.',
      'Tulis catatan singkat / refleksi kebiasaan ananda di rumah (boleh memakai tombol Dikte Suara).',
      'Opsional — Foto Dokumentasi Rumah: ketuk "Tambah Foto Dokumentasi" (maksimal 4 foto momen terbaik di rumah) + keterangan singkat, lalu ketuk "Simpan Rekap Semester". Foto akan tampil rapi di Lampiran PDF rapor semester.',
    ],
  },
  {
    title: '3. Cara Mengisi Catatan Rumah Harian & Melihat Catatan Guru',
    bullets: [
      'Di halaman "Beranda", tersedia 2 tab terpisah: "Catatan Rumah" (untuk diisi Ayah/Bunda) dan "Dari Sekolah" (hasil pengamatan guru). Keduanya tersimpan terpisah dan tidak saling menimpa.',
      'Ketuk salah satu dari 7 kebiasaan pada tab "Catatan Rumah", pilih capaian, boleh tambahkan catatan atau foto kegiatan (foto otomatis dioptimalkan agar ringan), lalu ketuk "Simpan Catatan Rumah".',
      'Ayah/Bunda juga dapat mengganti foto profil ananda dengan mengetuk lingkaran foto di kartu nama anak di Beranda.',
    ],
  },
  {
    title: '4. Memantau Laporan & Mengirim Pesan ke Guru',
    bullets: [
      'Di menu "Laporan", Ayah/Bunda dapat melihat perkembangan ananda per Harian, Pekanan, Bulanan (dilengkapi pemilih bulan langsung), dan Semester. Ketuk foto dokumentasi untuk memperbesar layar penuh.',
      'Laporan PDF dapat diunduh/dicetak setelah Catatan Rumah dan Penilaian Sekolah lengkap 7/7.',
      'Di menu "Pesan", Ayah/Bunda dapat berkirim pesan teks, dikte suara, atau Pesan Suara (Voice Note) langsung dengan guru kelas ananda.',
    ],
  },
  {
    title: '5. Fitur Ramah Pengguna (UDL), Pengingat, & Keamanan PIN',
    bullets: [
      'Ketuk ikon Speaker di setiap halaman untuk mendengarkan panduan suara dari karakter maskot TK IT Ar-Rahman Al-Ikhlas.',
      'Di menu "Profil" -> "Tampilan & Aksesibilitas (UDL)", Ayah/Bunda dapat memperbesar huruf, memilih Mode Sederhana (1 kebiasaan per layar), tema Terang/Gelap/Kontras Tinggi, atau bahasa Indonesia / Basa Sunda.',
      'Bila fitur Pengingat Lembut Harian diaktifkan oleh sekolah, Ayah/Bunda dapat mengatur jam pengingat sendiri & menambahkannya ke Kalender HP (.ics). Ganti PIN pribadi kapan saja di menu "Profil" -> "Ubah PIN Masuk (6 Angka)". Jika lupa PIN atau ada kendala, silakan hubungi Wali Kelas.',
    ],
  },
];

export async function generateGuidePdf({
  audience = 'teacher', // 'teacher' | 'parent'
  school = null,
} = {}) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default || autoTableMod.autoTable;

  const isParent = audience === 'parent';
  const schoolName = school?.name || 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta';
  const schoolNpsn = school?.npsn || '70062732';
  const accentRgb = isParent ? [194, 65, 12] : [15, 118, 110];
  const accentDarkRgb = isParent ? [154, 52, 18] : [11, 79, 74];
  const accentSoftRgb = isParent ? [255, 244, 232] : [227, 244, 241];

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 17;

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
  doc.setFontSize(13);
  doc.setTextColor(...accentDarkRgb);
  doc.text(schoolName.toUpperCase(), textX, y + 5.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  doc.text(`NPSN ${schoolNpsn}  |  ${APP_URL}`, textX, y + 10.2);

  // Badge peran panduan
  const roleBadgeText = isParent
    ? 'PANDUAN PENGGUNAAN — KHUSUS ORANG TUA / WALI MURID'
    : 'PANDUAN PENGGUNAAN — KHUSUS GURU & KEPALA SEKOLAH';
  doc.setFillColor(...accentSoftRgb);
  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(0.35);
  doc.roundedRect(textX, y + 12.2, contentWidth - (textX - margin), 6.5, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...accentDarkRgb);
  doc.text(roleBadgeText, textX + 2.5, y + 16.5);

  y += 22;
  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.25);
  doc.line(margin, y + 1.2, pageWidth - margin, y + 1.2);
  y += 6;

  // Judul utama & pengantar singkat
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 24, 39);
  doc.text('Aplikasi E-Laporan 7 Kebiasaan Anak Indonesia Hebat (UDL)', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  const introText = isParent
    ? 'Panduan ringkas ini disusun khusus untuk Ayah/Bunda Wali Murid agar mudah memantau dan mengisi 7 Kebiasaan Anak Indonesia Hebat di rumah, melihat perkembangan ananda di sekolah, serta berkomunikasi dengan guru.'
    : 'Panduan ringkas ini disusun khusus untuk Guru Kelas dan Kepala Sekolah dalam mengisi pemantauan harian maupun Rekap Semester 7 Kebiasaan Anak Indonesia Hebat, mencetak rapor PDF, dan mengarsipkan ke Google Drive.';
  const introLines = doc.splitTextToSize(introText, contentWidth);
  doc.text(introLines, margin, y);
  y += introLines.length * 4.2 + 3.5;

  // Tabel Ringkas 7 Kebiasaan & Skala Capaian BB–BSB
  const habitRows = HABITS.map((h, idx) => [String(idx + 1), h.name, h.nameSu]);
  const scaleRows = LEVELS.slice(1).map((lvl) => [lvl.code, lvl.label, lvl.labelSu]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', '7 Kebiasaan Anak Indonesia Hebat', 'Padanan Basa Sunda']],
    body: habitRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.4,
      cellPadding: 2,
      textColor: [17, 24, 39],
      lineColor: [180, 188, 198],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: accentSoftRgb,
      textColor: accentDarkRgb,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 85, fontStyle: 'bold' },
      2: { cellWidth: 85 },
    },
  });

  y = (doc.lastAutoTable?.finalY || y + 40) + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Kode', 'Skala Capaian (Apresiatif, Tanpa Peringkat)', 'Basa Sunda']],
    body: scaleRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.4,
      cellPadding: 2,
      textColor: [17, 24, 39],
      lineColor: [180, 188, 198],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [243, 244, 246],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 96, fontStyle: 'bold' },
      2: { cellWidth: 66 },
    },
  });

  y = (doc.lastAutoTable?.finalY || y + 30) + 6;

  const ensureSpace = (neededMm) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 16;
    }
  };

  const sections = isParent ? PARENT_GUIDE_SECTIONS : TEACHER_GUIDE_SECTIONS;

  for (const sec of sections) {
    // Hitung perkiraan tinggi bagian agar judul + butir tidak terpecah tanggung di ujung halaman
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.9);
    let estSectionH = 11;
    for (const item of sec.bullets) {
      const isSub = item.startsWith('  ');
      const indentX = isSub ? margin + 8 : margin + 4.5;
      const lines = doc.splitTextToSize(item.trim(), contentWidth - (indentX - margin));
      estSectionH += lines.length * 4.2 + 1.8;
    }
    ensureSpace(Math.min(estSectionH, 58));

    // Header blok bagian
    doc.setFillColor(...accentSoftRgb);
    doc.roundedRect(margin, y, contentWidth, 7.2, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(...accentDarkRgb);
    doc.text(sec.title, margin + 3, y + 5);
    y += 10.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.9);
    doc.setTextColor(31, 41, 55);

    for (const item of sec.bullets) {
      const isSub = item.startsWith('  ');
      const cleanText = item.trim();
      const indentX = isSub ? margin + 8 : margin + 4.5;
      const bulletX = isSub ? margin + 5.5 : margin + 1.8;
      const wrapWidth = contentWidth - (indentX - margin);
      const lines = doc.splitTextToSize(cleanText, wrapWidth);
      const blockH = lines.length * 4.2 + 1.8;

      ensureSpace(blockH);
      if (!isSub) {
        doc.setFillColor(...accentRgb);
        doc.circle(bulletX, y - 1.1, 0.9, 'F');
      }
      doc.text(lines, indentX, y);
      y += blockH;
    }

    y += 2.5;
  }

  // Kotak bantuan penutup
  ensureSpace(20);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...accentDarkRgb);
  doc.text('Butuh Bantuan?', margin + 3.5, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(55, 65, 81);
  const helpText = isParent
    ? 'Jika lupa PIN, kesulitan masuk, atau mengalami kendala gawai/aplikasi, silakan hubungi Wali Kelas atau Admin Sekolah TK IT Ar-Rahman Al-Ikhlas Sindangkerta.'
    : 'Jika lupa PIN, perlu tambah/edit data siswa, atau kendala integrasi Google Drive, silakan hubungi Admin Sekolah TK IT Ar-Rahman Al-Ikhlas Sindangkerta.';
  doc.text(doc.splitTextToSize(helpText, contentWidth - 7), margin + 3.5, y + 9.8);

  // Footer nomor halaman di setiap halaman
  const totalPages = doc.getNumberOfPages();
  const printDate = formatPrintDateId(new Date());
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(107, 114, 128);
    doc.text(`${schoolName}  ·  Dicetak ${printDate}`, margin, pageHeight - 7.5);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - margin, pageHeight - 7.5, {
      align: 'right',
    });
  }

  const fileName = isParent
    ? 'Panduan_WaliMurid_ELaporan_TKIT.pdf'
    : 'Panduan_Guru_KepalaSekolah_ELaporan_TKIT.pdf';

  const dataUri = doc.output('datauristring');
  const pdfBase64 = dataUri.split(',')[1] || '';

  return {
    fileName,
    pdfBase64,
    download: () => doc.save(fileName),
  };
}
