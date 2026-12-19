  /**
  * Google Apps Script Bridge — Arsip PDF Laporan Semester ke Google Drive
  * TK IT Ar-Rahman Al-Ikhlas Sindangkerta (NPSN 70062732)
  *
  * Struktur Folder Otomatis:
  *   <Folder Utama (atau My Drive)>
  *   └── Data 7 Kebiasaan Anak Indonesia Hebat Semester Ganjil Tahun Ajaran 2026/2027
  *       ├── Data Anak Kelas A
  *       │   └── KianFajar_2026-12-19.pdf
  *       └── Data Anak Kelas B
  *           └── Afnan_2026-12-19.pdf
  *
  * CARA PASANG (cukup 1 kali, ~5 menit):
  * 1. Masuk ke akun Google Drive resmi sekolah, lalu buka https://script.google.com
  * 2. Klik "New Project" (Proyek Baru), beri nama: E-Laporan Drive Bridge
  * 3. Hapus isi awal, lalu salin-tempel seluruh kode file ini.
  * 4. Ubah nilai SECRET_TOKEN di bawah menjadi kata rahasia buatan Anda
  *    (contoh: "tk-arrahman-drive-2026-rahasia").
  * 5. (Opsional) Jika ingin menyimpan di dalam folder tertentu di Drive,
  *    isi DEFAULT_ROOT_FOLDER_ID dengan ID folder tersebut (bagian akhir URL folder Drive).
  *    Biarkan kosong '' untuk langsung membuat folder di My Drive.
  * 6. Klik "Deploy" -> "New deployment" -> pilih tipe "Web app":
  *    - Execute as: Me (akun Google Drive sekolah)
  *    - Who has access: Anyone (keamanan dijaga dengan SECRET_TOKEN)
  * 7. Klik "Deploy", izinkan akses Google Drive saat diminta, lalu salin URL Web App (.../exec).
  * 8. Di Vercel (Settings -> Environment Variables) atau file .env lokal, tambahkan:
  *    - GDRIVE_WEBHOOK_URL = <URL Web App tadi>
  *    - GDRIVE_SECRET      = <SECRET_TOKEN yang sama persis>
  *    Lalu Redeploy di Vercel.
  */

  var SECRET_TOKEN = 'GANTI_DENGAN_TOKEN_RAHASIA_ANDA';
  var DEFAULT_ROOT_FOLDER_ID = '';

  function getOrCreateFolder_(parentFolder, name) {
    var iter = parentFolder.getFoldersByName(name);
    if (iter.hasNext()) {
      return iter.next();
    }
    return parentFolder.createFolder(name);
  }

  function jsonOut_(obj) {
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
      ContentService.MimeType.JSON
    );
  }

  function doGet() {
    return jsonOut_({
      ok: true,
      service: 'E-Laporan 7 Kebiasaan Google Drive Bridge',
    });
  }

  function doPost(e) {
    try {
      var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
      var data = JSON.parse(raw);

      if (!SECRET_TOKEN || SECRET_TOKEN === 'GANTI_DENGAN_TOKEN_RAHASIA_ANDA') {
        return jsonOut_({ ok: false, error: 'SECRET_TOKEN belum diatur di Google Apps Script.' });
      }
      if (!data || data.secret !== SECRET_TOKEN) {
        return jsonOut_({ ok: false, error: 'Token rahasia Google Drive tidak cocok.' });
      }

      var semesterFolderName = String(data.semesterFolder || '').trim();
      var classFolderName = String(data.classFolder || '').trim();
      var fileName = String(data.fileName || '').trim();
      var pdfBase64 = String(data.pdfBase64 || '').trim();

      if (!semesterFolderName || !classFolderName || !fileName || !pdfBase64) {
        return jsonOut_({ ok: false, error: 'Data folder, nama file, atau PDF tidak lengkap.' });
      }

      var rootId = String(data.rootFolderId || DEFAULT_ROOT_FOLDER_ID || '').trim();
      var rootFolder = rootId ? DriveApp.getFolderById(rootId) : DriveApp.getRootFolder();

      var semesterFolder = getOrCreateFolder_(rootFolder, semesterFolderName);
      var classFolder = getOrCreateFolder_(semesterFolder, classFolderName);

      // Hapus file lama dengan nama persis sama di folder kelas agar tidak dobel saat revisi di hari yang sama
      var existing = classFolder.getFilesByName(fileName);
      while (existing.hasNext()) {
        existing.next().setTrashed(true);
      }

      var bytes = Utilities.base64Decode(pdfBase64);
      var blob = Utilities.newBlob(bytes, 'application/pdf', fileName);
      var file = classFolder.createFile(blob);

      return jsonOut_({
        ok: true,
        fileId: file.getId(),
        fileUrl: file.getUrl(),
        fileName: file.getName(),
        folderPath: semesterFolderName + '/' + classFolderName,
      });
    } catch (err) {
      return jsonOut_({
        ok: false,
        error: err && err.message ? err.message : String(err),
      });
    }
  }
