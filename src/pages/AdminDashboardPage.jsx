import React, { useEffect, useMemo, useState } from 'react';
import {
  HABITS,
  formatPrintDateId,
  formatShortDateId,
  getHabitSourceEntry,
  getSemesterKeyFromDate,
  getSemesterOptions,
  parseDateKeyLocal,
  resolveReportTitimangsaDate,
} from '../data/habits';
import {
  buildSemesterTrackingData,
  buildSemesterTrackingWhatsAppText,
  downloadSemesterTrackingCsv,
  generateSemesterTrackingPdf,
} from '../utils/semesterTrackingExport';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

const CLASS_OPTIONS = ['TK A', 'TK B'];

export function AdminDashboardPage({
  user,
  school,
  teachers,
  admins,
  students,
  reports,
  semesterReports = {},
  dateKey,
  semesterKey: initialSemesterKey,
  activeTab,
  onChangeTab,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onUpdateSchoolSettings,
}) {
  const { speak } = useUDL();
  const [togglingSchoolReminder, setTogglingSchoolReminder] = useState(false);
  const [reportDateDraft, setReportDateDraft] = useState(school?.reportDate || '');
  const [savingReportDate, setSavingReportDate] = useState(false);
  const [trackingSemKey, setTrackingSemKey] = useState(
    () => initialSemesterKey || getSemesterKeyFromDate(dateKey)
  );
  const [trackingClass, setTrackingClass] = useState('all');
  const [exportingTrackingPdf, setExportingTrackingPdf] = useState(false);
  const [trackingNotice, setTrackingNotice] = useState('');

  useEffect(() => {
    setReportDateDraft(school?.reportDate || '');
  }, [school?.reportDate]);

  const activeTitimangsaKey = resolveReportTitimangsaDate({
    school,
    referenceDateKey: dateKey,
  });
  const activeTitimangsaLabel = formatPrintDateId(parseDateKeyLocal(activeTitimangsaKey));

  const activeStudentsForTracking = useMemo(() => {
    const activeOnly = students.filter((s) => s.isActive !== false);
    if (trackingClass === 'all') return activeOnly;
    return activeOnly.filter((s) => s.classGroup === trackingClass);
  }, [students, trackingClass]);

  const trackingSemesterOptions = useMemo(() => {
    const keys = [];
    for (const sid of Object.keys(semesterReports || {})) {
      keys.push(...Object.keys(semesterReports[sid] || {}));
    }
    return getSemesterOptions(dateKey, keys);
  }, [dateKey, semesterReports]);

  const trackingSummary = useMemo(
    () =>
      buildSemesterTrackingData({
        students: activeStudentsForTracking,
        semesterReports,
        semesterKey: trackingSemKey,
      }),
    [activeStudentsForTracking, semesterReports, trackingSemKey]
  );

  const trackingScopeLabel = trackingClass === 'all' ? 'Semua Kelas' : trackingClass;

  const handleAdminDownloadTrackingPdf = async () => {
    if (exportingTrackingPdf) return;
    setExportingTrackingPdf(true);
    setTrackingNotice('');
    try {
      const res = await generateSemesterTrackingPdf({
        school,
        students: activeStudentsForTracking,
        semesterReports,
        semesterKey: trackingSemKey,
        scopeLabel: trackingScopeLabel,
      });
      res.download();
      setTrackingNotice(`PDF rekap tracking (${res.fileName}) berhasil diunduh.`);
    } catch (err) {
      setTrackingNotice(err?.message || 'Gagal membuat PDF rekap tracking.');
    } finally {
      setExportingTrackingPdf(false);
    }
  };

  const handleAdminDownloadTrackingCsv = () => {
    const res = downloadSemesterTrackingCsv({
      students: activeStudentsForTracking,
      semesterReports,
      semesterKey: trackingSemKey,
      scopeLabel: trackingScopeLabel,
    });
    setTrackingNotice(`File Excel/CSV (${res.fileName}) berhasil diunduh.`);
  };

  const handleAdminCopyTrackingWa = async () => {
    const text = buildSemesterTrackingWhatsAppText({
      school,
      students: activeStudentsForTracking,
      semesterReports,
      semesterKey: trackingSemKey,
      scopeLabel: trackingScopeLabel,
    });
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setTrackingNotice('Teks rekap tracking WhatsApp berhasil disalin!');
    } catch {
      setTrackingNotice('Gagal menyalin otomatis. Silakan unduh PDF atau CSV.');
    }
  };
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'teacher' | 'parent' | 'admin'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [classFilter, setClassFilter] = useState('all');
  const [attentionOnly, setAttentionOnly] = useState(false);

  // Modal states
  const [accountModal, setAccountModal] = useState(null); // { mode: 'create' | 'edit', data: {...} }
  const [studentModal, setStudentModal] = useState(null); // { mode: 'create' | 'edit', data: {...} }
  const [confirmDelete, setConfirmDelete] = useState(null); // { kind: 'account' | 'student', accountType, id, label }
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Combine all accounts for Kelola Akun
  const allAccounts = useMemo(() => {
    const list = [];
    for (const a of admins) {
      list.push({
        id: a.id,
        accountType: 'admin',
        roleLabel: 'Admin',
        name: a.name,
        fullName: a.fullName || a.name,
        classGroup: '-',
        phone: a.phone,
        isActive: a.isActive !== false,
      });
    }
    for (const t of teachers) {
      const isPrincipal = t.role === 'principal';
      list.push({
        id: t.id,
        accountType: isPrincipal ? 'principal' : 'teacher',
        roleLabel: isPrincipal ? 'Kepala Sekolah' : 'Guru',
        name: t.name,
        fullName: t.fullName || t.name,
        classGroup: isPrincipal ? '-' : t.classGroup,
        phone: t.phone,
        isActive: t.isActive !== false,
      });
    }
    for (const s of students) {
      list.push({
        id: s.id,
        accountType: 'parent',
        roleLabel: 'Wali Murid',
        name: s.parentName,
        fullName: `${s.parentName} (Wali ${s.name})`,
        studentName: s.name,
        classGroup: s.classGroup,
        phone: s.phone,
        isActive: s.isActive !== false,
      });
    }
    return list;
  }, [admins, teachers, students]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allAccounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.accountType !== roleFilter) return false;
      if (statusFilter === 'active' && !acc.isActive) return false;
      if (statusFilter === 'inactive' && acc.isActive) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.fullName.toLowerCase().includes(q) ||
        acc.phone.includes(q) ||
        acc.classGroup.toLowerCase().includes(q)
      );
    });
  }, [allAccounts, search, roleFilter, statusFilter]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'all' && s.classGroup !== classFilter) return false;
      if (attentionOnly && !s.attention) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        s.classGroup.toLowerCase().includes(q)
      );
    });
  }, [students, search, classFilter, attentionOnly]);

  // School stats
  const stats = useMemo(() => {
    const activeAccounts = allAccounts.filter((a) => a.isActive).length;
    const inactiveAccounts = allAccounts.length - activeAccounts;
    const onlyTeachers = teachers.filter((t) => t.role !== 'principal');
    const principals = teachers.filter((t) => t.role === 'principal');
    let completeToday = 0;
    let partialToday = 0;
    for (const s of students) {
      const dayHabits = reports[s.id]?.[dateKey]?.habits || {};
      const filled = HABITS.filter(
        (h) => (getHabitSourceEntry(dayHabits, h.id, 'teacher')?.level || 0) > 0
      ).length;
      if (filled === 7) completeToday += 1;
      else if (filled > 0) partialToday += 1;
    }
    return {
      totalStudents: students.length,
      totalTeachers: onlyTeachers.length,
      totalPrincipals: principals.length,
      totalAdmins: admins.length,
      activeAccounts,
      inactiveAccounts,
      completeToday,
      partialToday,
      noneToday: Math.max(0, students.length - completeToday - partialToday),
    };
  }, [allAccounts, students, teachers, admins, reports, dateKey]);

  const handleExportCsv = () => {
    const headers = [
      'Nama Siswa',
      'Kelas',
      'Wali Murid',
      'No HP',
      'Status Akun',
      `Sekolah (${dateKey})`,
      `Rumah (${dateKey})`,
    ];
    const rows = students.map((s) => {
      const dayHabits = reports[s.id]?.[dateKey]?.habits || {};
      const tFilled = HABITS.filter(
        (h) => (getHabitSourceEntry(dayHabits, h.id, 'teacher')?.level || 0) > 0
      ).length;
      const pFilled = HABITS.filter(
        (h) => (getHabitSourceEntry(dayHabits, h.id, 'parent')?.level || 0) > 0
      ).length;
      return [
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.classGroup}"`,
        `"${s.parentName.replace(/"/g, '""')}"`,
        `"${s.phone}"`,
        s.isActive !== false ? 'Aktif' : 'Nonaktif',
        `${tFilled}/7`,
        `${pFilled}/7`,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-erapor-${dateKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openCreateAccount = () => {
    setFormError('');
    setAccountModal({
      mode: 'create',
      data: {
        accountType: 'teacher',
        name: '',
        fullName: '',
        parentName: '',
        studentName: '',
        classGroup: 'TK B',
        phone: '',
        pin: '',
        isActive: true,
      },
    });
  };

  const openEditAccount = (acc) => {
    setFormError('');
    setAccountModal({
      mode: 'edit',
      data: {
        id: acc.id,
        accountType: acc.accountType,
        name: acc.accountType === 'parent' ? acc.studentName : acc.name,
        fullName: acc.fullName,
        parentName: acc.accountType === 'parent' ? acc.name : '',
        classGroup: acc.classGroup === '-' ? 'TK B' : acc.classGroup,
        phone: acc.phone,
        pin: '',
        isActive: acc.isActive,
      },
    });
  };

  const submitAccountModal = async (e) => {
    e.preventDefault();
    if (!accountModal) return;
    setFormError('');
    const d = accountModal.data;
    setSaving(true);
    try {
      if (accountModal.mode === 'create') {
        await onCreateAccount(d);
      } else {
        const patch = {
          phone: d.phone,
          isActive: d.isActive,
        };
        if (d.pin.trim()) patch.pin = d.pin.trim();
        if (d.accountType === 'admin') {
          patch.name = d.name;
          patch.fullName = d.fullName;
        } else if (d.accountType === 'teacher' || d.accountType === 'principal') {
          patch.name = d.name;
          patch.fullName = d.fullName;
          patch.classGroup = d.accountType === 'principal' ? '' : d.classGroup;
        } else {
          patch.name = d.name;
          patch.parentName = d.parentName;
          patch.classGroup = d.classGroup;
        }
        await onUpdateAccount(d.accountType, d.id, patch);
      }
      setAccountModal(null);
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan akun.');
    } finally {
      setSaving(false);
    }
  };

  const openCreateStudent = () => {
    setFormError('');
    setStudentModal({
      mode: 'create',
      data: {
        name: '',
        classGroup: 'TK B',
        parentName: '',
        phone: '',
        pin: '123456',
        attention: false,
        isActive: true,
      },
    });
  };

  const openEditStudent = (s) => {
    setFormError('');
    setStudentModal({
      mode: 'edit',
      data: {
        id: s.id,
        name: s.name,
        classGroup: s.classGroup,
        parentName: s.parentName,
        phone: s.phone,
        pin: '',
        attention: Boolean(s.attention),
        isActive: s.isActive !== false,
      },
    });
  };

  const submitStudentModal = async (e) => {
    e.preventDefault();
    if (!studentModal) return;
    setFormError('');
    const d = studentModal.data;
    setSaving(true);
    try {
      if (studentModal.mode === 'create') {
        await onCreateStudent({
          studentName: d.name,
          name: d.name,
          classGroup: d.classGroup,
          parentName: d.parentName,
          phone: d.phone,
          pin: d.pin,
          attention: d.attention,
          isActive: d.isActive,
        });
      } else {
        const patch = {
          name: d.name,
          classGroup: d.classGroup,
          parentName: d.parentName,
          phone: d.phone,
          attention: d.attention,
          isActive: d.isActive,
        };
        if (d.pin.trim()) patch.pin = d.pin.trim();
        await onUpdateStudent(d.id, patch);
      }
      setStudentModal(null);
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  };

  const executeConfirmDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      if (confirmDelete.kind === 'student') {
        await onDeleteStudent(confirmDelete.id);
      } else {
        await onDeleteAccount(confirmDelete.accountType, confirmDelete.id);
      }
      setConfirmDelete(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="scroll-content" style={{ gap: 14 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <div>
          <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            Admin · {school?.name}
          </div>
          <h1 style={{ margin: 0, fontSize: '1.375rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
            {activeTab === 'accounts'
              ? 'Kelola Akun Pengguna'
              : activeTab === 'students'
              ? 'Kelola Data Siswa'
              : `Halo, ${user.name}`}
          </h1>
        </div>
        <button
          type="button"
          onClick={() =>
            speak(
              `Panel Admin ${school?.name}. Total ${stats.totalStudents} siswa, ${stats.totalTeachers} guru. ${stats.activeAccounts} akun aktif, ${stats.inactiveAccounts} akun nonaktif.`
            )
          }
          aria-label="Bacakan ringkasan admin"
          className="btn-tts"
        >
          <AppIcon name="speaker" size={22} />
        </button>
      </div>

      {/* TAB: RINGKASAN (home) */}
      {activeTab === 'home' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            className="hero-card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: '0.875rem', fontWeight: 700 }}>
              Ringkasan Sekolah · {formatShortDateId(dateKey)}
            </div>
            <div className="responsive-grid-3">
              <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 14, padding: 10 }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.totalStudents}</div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700 }}>Siswa</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 14, padding: 10 }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.totalTeachers}</div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700 }}>Guru</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 14, padding: 10 }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.activeAccounts}</div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700 }}>Akun Aktif</div>
              </div>
            </div>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700 }}>
              Laporan hari ini: {stats.completeToday} lengkap · {stats.partialToday} sebagian · {stats.noneToday} belum diisi
              {stats.inactiveAccounts > 0 ? ` · ${stats.inactiveAccounts} akun dinonaktifkan` : ''}
            </div>
          </div>

          <div className="responsive-grid-2">
            <button
              type="button"
              onClick={() => onChangeTab('accounts')}
              className="card-surface"
              style={{
                padding: 14,
                minHeight: 90,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                textAlign: 'left',
                cursor: 'pointer',
                color: 'var(--text-main)',
              }}
            >
              <AppIcon name="profile" size={26} color="var(--primary)" />
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800 }}>Kelola Akun</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Buat, edit, reset PIN, aktif/nonaktif
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('students')}
              className="card-surface"
              style={{
                padding: 14,
                minHeight: 90,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                textAlign: 'left',
                cursor: 'pointer',
                color: 'var(--text-main)',
              }}
            >
              <AppIcon name="people" size={26} color="var(--primary)" />
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800 }}>Kelola Siswa</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Tambah, edit, hapus data siswa
                </div>
              </div>
            </button>
          </div>

          {onUpdateSchoolSettings && (
            <div className="card-surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                    Aktifkan Pengingat Lembut Harian
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4, marginTop: 2 }}>
                    {school?.dailyReminderEnabled
                      ? 'Aktif di akun Wali Murid (banner Beranda, notifikasi browser, dan tombol Kalender HP .ics).'
                      : 'Disembunyikan dari akun Wali Murid (cocok saat sedang fokus pengisian Rekap Semester).'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(school?.dailyReminderEnabled)}
                  aria-label="Aktifkan Pengingat Lembut Harian untuk Wali Murid"
                  disabled={togglingSchoolReminder}
                  onClick={async () => {
                    setTogglingSchoolReminder(true);
                    try {
                      await onUpdateSchoolSettings({
                        dailyReminderEnabled: !school?.dailyReminderEnabled,
                      });
                    } finally {
                      setTogglingSchoolReminder(false);
                    }
                  }}
                  className="udl-switch"
                  style={{
                    color: school?.dailyReminderEnabled ? 'var(--primary-deep)' : 'var(--text-muted)',
                    opacity: togglingSchoolReminder ? 0.65 : 1,
                    flex: 'none',
                  }}
                >
                  <span>{school?.dailyReminderEnabled ? 'On' : 'Off'}</span>
                  <span
                    className="udl-switch-track"
                    style={{ background: school?.dailyReminderEnabled ? 'var(--primary)' : '#6B7280' }}
                  >
                    <span
                      className="udl-switch-thumb"
                      style={{ left: school?.dailyReminderEnabled ? 25 : 3 }}
                    />
                  </span>
                </button>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div>
                  <label
                    htmlFor="admin-home-report-date"
                    style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--primary-deep)', display: 'block' }}
                  >
                    Tanggal Titimangsa Rapor (PDF)
                  </label>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4, marginTop: 2 }}>
                    {school?.reportDate
                      ? `Tanggal khusus aktif: Sindangkerta, ${activeTitimangsaLabel} (menggantikan otomatis tanggal 23).`
                      : `Otomatis tanggal 23 sesuai semester aktif: Sindangkerta, ${activeTitimangsaLabel}.`}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    id="admin-home-report-date"
                    type="date"
                    value={reportDateDraft}
                    onChange={(e) => setReportDateDraft(e.target.value)}
                    style={{
                      height: 44,
                      borderRadius: 12,
                      border: '2px solid var(--border-input)',
                      padding: '0 12px',
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      flex: '1 1 160px',
                    }}
                  />
                  <button
                    type="button"
                    disabled={savingReportDate || !reportDateDraft || reportDateDraft === (school?.reportDate || '')}
                    onClick={async () => {
                      setSavingReportDate(true);
                      try {
                        await onUpdateSchoolSettings({ reportDate: reportDateDraft });
                      } finally {
                        setSavingReportDate(false);
                      }
                    }}
                    className="btn-primary"
                    style={{ minHeight: 44, width: 'auto', padding: '0 16px', fontSize: '0.875rem' }}
                  >
                    {savingReportDate ? 'Menyimpan...' : 'Simpan Tanggal'}
                  </button>
                  {school?.reportDate && (
                    <button
                      type="button"
                      disabled={savingReportDate}
                      onClick={async () => {
                        setSavingReportDate(true);
                        try {
                          await onUpdateSchoolSettings({ reportDate: '' });
                          setReportDateDraft('');
                        } finally {
                          setSavingReportDate(false);
                        }
                      }}
                      className="btn-secondary"
                      style={{ minHeight: 44, width: 'auto', padding: '0 14px', fontSize: '0.84rem' }}
                    >
                      Reset Otomatis Tgl 23
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="card-surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                Rekap &amp; Tracking Pengisian Semester
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Pantau jumlah siswa aktif yang belum mengisi bagian Sekolah atau Rumah, lalu unduh PDF/Excel atau salin teks WA.
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                aria-label="Pilih semester rekap tracking"
                value={trackingSemKey}
                onChange={(e) => setTrackingSemKey(e.target.value)}
                style={{
                  height: 42,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  padding: '0 10px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  flex: '1.4 1 180px',
                }}
              >
                {trackingSemesterOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.fullLabel}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter kelas rekap tracking"
                value={trackingClass}
                onChange={(e) => setTrackingClass(e.target.value)}
                style={{
                  height: 42,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  padding: '0 10px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  flex: '1 1 120px',
                }}
              >
                <option value="all">Semua Kelas</option>
                {CLASS_OPTIONS.map((cg) => (
                  <option key={cg} value={cg}>
                    {cg}
                  </option>
                ))}
              </select>
            </div>

            <div className="responsive-grid-3" style={{ gap: 8 }}>
              <div
                style={{
                  borderRadius: 12,
                  padding: '8px 10px',
                  background: '#ECFDF5',
                  border: '1.5px solid #A7F3D0',
                  color: '#065F46',
                }}
              >
                <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                  {trackingSummary.bothCompleteCount}/{trackingSummary.total}
                </div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800 }}>Lengkap</div>
              </div>
              <div
                style={{
                  borderRadius: 12,
                  padding: '8px 10px',
                  background: trackingSummary.parentIncompleteCount > 0 ? '#FEF2F2' : '#ECFDF5',
                  border: `1.5px solid ${trackingSummary.parentIncompleteCount > 0 ? '#FECACA' : '#A7F3D0'}`,
                  color: trackingSummary.parentIncompleteCount > 0 ? '#991B1B' : '#065F46',
                }}
              >
                <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                  {trackingSummary.parentIncompleteCount} anak
                </div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800 }}>Belum Rumah</div>
              </div>
              <div
                style={{
                  borderRadius: 12,
                  padding: '8px 10px',
                  background: trackingSummary.teacherIncompleteCount > 0 ? '#FFFBEB' : '#ECFDF5',
                  border: `1.5px solid ${trackingSummary.teacherIncompleteCount > 0 ? '#FDE68A' : '#A7F3D0'}`,
                  color: trackingSummary.teacherIncompleteCount > 0 ? '#92400E' : '#065F46',
                }}
              >
                <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                  {trackingSummary.teacherIncompleteCount} anak
                </div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800 }}>Belum Sekolah</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleAdminDownloadTrackingPdf}
                disabled={exportingTrackingPdf}
                className="btn-primary"
                style={{ flex: '1 1 130px', minHeight: 44, padding: '0 12px', fontSize: '0.82rem' }}
              >
                <AppIcon name="download" size={16} />
                <span>{exportingTrackingPdf ? 'Menyiapkan PDF...' : 'Unduh PDF Rekap'}</span>
              </button>
              <button
                type="button"
                onClick={handleAdminDownloadTrackingCsv}
                className="btn-secondary"
                style={{ flex: '1 1 110px', minHeight: 44, padding: '0 12px', fontSize: '0.82rem' }}
              >
                <AppIcon name="report" size={16} />
                <span>Excel (CSV)</span>
              </button>
              <button
                type="button"
                onClick={handleAdminCopyTrackingWa}
                className="btn-secondary"
                style={{ flex: '1 1 120px', minHeight: 44, padding: '0 12px', fontSize: '0.82rem' }}
              >
                <AppIcon name="messages" size={16} />
                <span>Salin Teks WA</span>
              </button>
            </div>

            {trackingNotice && (
              <div
                role="status"
                style={{
                  fontSize: '0.79rem',
                  fontWeight: 700,
                  padding: '7px 10px',
                  borderRadius: 10,
                  background: '#ECFDF5',
                  color: '#065F46',
                  border: '1px solid #A7F3D0',
                }}
              >
                {trackingNotice}
              </div>
            )}
          </div>

          <button type="button" onClick={handleExportCsv} className="btn-secondary">
            <AppIcon name="download" size={20} />
            <span>Unduh Rekap Harian Sekolah (CSV)</span>
          </button>

          <div className="card-surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              Rekomendasi Fungsi Admin
            </div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              • <strong>Reset PIN Cepat:</strong> Bantu wali murid atau guru yang lupa PIN langsung dari tab Akun.
              <br />• <strong>Nonaktifkan Akun:</strong> Akun yang dinonaktifkan otomatis keluar dari sesi dan tidak dapat masuk kembali.
              <br />• <strong>Kelompok Kelas:</strong> Atur siswa antara TK A dan TK B agar guru hanya melihat kelompoknya masing-masing.
            </div>
          </div>
        </div>
      )}

      {/* TAB: KELOLA AKUN (accounts) */}
      {activeTab === 'accounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={openCreateAccount} className="btn-primary" style={{ minHeight: 48 }}>
            <AppIcon name="plus" size={20} />
            <span>Tambah Akun Baru</span>
          </button>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, kelas, atau nomor HP..."
            aria-label="Cari akun"
            style={{
              height: 46,
              borderRadius: 14,
              border: '2px solid var(--border-input)',
              padding: '0 14px',
              fontSize: '0.9375rem',
              background: 'var(--bg-card)',
              color: 'var(--text-main)',
            }}
          />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: `Semua (${allAccounts.length})` },
              { id: 'teacher', label: `Guru (${stats.totalTeachers})` },
              { id: 'principal', label: `Kepala Sekolah (${stats.totalPrincipals})` },
              { id: 'parent', label: `Wali (${students.length})` },
              { id: 'admin', label: `Admin (${admins.length})` },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={roleFilter === p.id}
                onClick={() => setRoleFilter(p.id)}
                className="btn-pill-outline"
                style={{
                  minHeight: 38,
                  padding: '0 12px',
                  fontSize: '0.8125rem',
                  background: roleFilter === p.id ? 'var(--primary)' : 'var(--bg-card)',
                  color: roleFilter === p.id ? 'var(--primary-text)' : 'var(--text-main)',
                }}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setStatusFilter((s) => (s === 'all' ? 'inactive' : s === 'inactive' ? 'active' : 'all'))}
              className="btn-pill-outline"
              style={{ minHeight: 38, padding: '0 12px', fontSize: '0.8125rem' }}
            >
              Status: {statusFilter === 'all' ? 'Semua' : statusFilter === 'active' ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredAccounts.map((acc) => {
              const isSelf = acc.accountType === 'admin' && acc.id === user.id;
              return (
                <div
                  key={`${acc.accountType}-${acc.id}`}
                  className="card-surface"
                  style={{
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    opacity: acc.isActive ? 1 : 0.72,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '1rem', fontWeight: 800 }}>
                        {acc.name} {isSelf && <span style={{ fontSize: '0.75rem', color: 'var(--primary)' }}>(Anda)</span>}
                      </div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                        {acc.roleLabel} {acc.classGroup !== '-' ? `· ${acc.classGroup}` : ''} · {acc.phone}
                      </div>
                      {acc.accountType === 'parent' && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Siswa: {acc.studentName}</div>
                      )}
                    </div>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 12,
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        background: acc.isActive ? '#CDEBD6' : '#E5E7EB',
                        color: acc.isActive ? '#0B4F2F' : '#374151',
                        flex: 'none',
                      }}
                    >
                      {acc.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => openEditAccount(acc)}
                      className="btn-pill-outline"
                      style={{ minHeight: 38, padding: '0 12px', fontSize: '0.8125rem' }}
                    >
                      Edit / Reset PIN
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateAccount(acc.accountType, acc.id, { isActive: !acc.isActive })}
                          className="btn-pill-outline"
                          style={{
                            minHeight: 38,
                            padding: '0 12px',
                            fontSize: '0.8125rem',
                            borderColor: acc.isActive ? '#D97706' : '#0F766E',
                            color: acc.isActive ? '#B45309' : '#0F766E',
                          }}
                        >
                          {acc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              kind: 'account',
                              accountType: acc.accountType,
                              id: acc.id,
                              label: acc.fullName,
                            })
                          }
                          className="btn-pill-outline"
                          style={{
                            minHeight: 38,
                            padding: '0 12px',
                            fontSize: '0.8125rem',
                            borderColor: '#DC2626',
                            color: '#DC2626',
                          }}
                        >
                          Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: KELOLA SISWA (students) */}
      {activeTab === 'students' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={openCreateStudent} className="btn-primary" style={{ minHeight: 48 }}>
            <AppIcon name="plus" size={20} />
            <span>Tambah Siswa Baru</span>
          </button>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, wali murid, atau HP..."
            aria-label="Cari siswa"
            style={{
              height: 46,
              borderRadius: 14,
              border: '2px solid var(--border-input)',
              padding: '0 14px',
              fontSize: '0.9375rem',
              background: 'var(--bg-card)',
              color: 'var(--text-main)',
            }}
          />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['all', ...CLASS_OPTIONS].map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassFilter(cls)}
                className="btn-pill-outline"
                style={{
                  minHeight: 38,
                  padding: '0 12px',
                  fontSize: '0.8125rem',
                  background: classFilter === cls ? 'var(--primary)' : 'var(--bg-card)',
                  color: classFilter === cls ? 'var(--primary-text)' : 'var(--text-main)',
                }}
              >
                {cls === 'all' ? 'Semua Kelas' : cls}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAttentionOnly((v) => !v)}
              className="btn-pill-outline"
              style={{
                minHeight: 38,
                padding: '0 12px',
                fontSize: '0.8125rem',
                background: attentionOnly ? 'var(--bg-amber)' : 'var(--bg-card)',
                color: attentionOnly ? 'var(--text-amber)' : 'var(--text-main)',
              }}
            >
              Perlu Perhatian
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredStudents.map((s) => (
              <div key={s.id} className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      background: s.abg,
                      color: s.afg,
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flex: 'none',
                    }}
                  >
                    {s.initials}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '1rem', fontWeight: 800 }}>{s.name}</div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      {s.classGroup} · Wali: {s.parentName} ({s.phone})
                    </div>
                  </div>
                  {s.attention && (
                    <span
                      style={{
                        padding: '4px 8px',
                        borderRadius: 10,
                        background: '#FFE7B0',
                        color: '#6B3A00',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                      }}
                    >
                      Perhatian
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => openEditStudent(s)}
                    className="btn-pill-outline"
                    style={{ flex: 1, minHeight: 38, fontSize: '0.8125rem' }}
                  >
                    Edit Data Siswa
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        kind: 'student',
                        id: s.id,
                        label: `${s.name} (${s.classGroup})`,
                      })
                    }
                    className="btn-pill-outline"
                    style={{ minHeight: 38, padding: '0 14px', fontSize: '0.8125rem', borderColor: '#DC2626', color: '#DC2626' }}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH / EDIT AKUN */}
      {accountModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Form Akun">
          <form onSubmit={submitAccountModal} className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              {accountModal.mode === 'create' ? 'Tambah Akun Baru' : 'Edit Akun'}
            </h2>

            {accountModal.mode === 'create' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Peran Akun</label>
                <select
                  value={accountModal.data.accountType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setAccountModal((m) => ({
                      ...m,
                      data: {
                        ...m.data,
                        accountType: nextType,
                        classGroup: nextType === 'principal' ? '' : m.data.classGroup || 'TK B',
                      },
                    }));
                  }}
                  style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px', fontWeight: 700 }}
                >
                  <option value="teacher">Guru</option>
                  <option value="principal">Kepala Sekolah</option>
                  <option value="parent">Wali Murid (+ Siswa)</option>
                  <option value="admin">Admin Sekolah</option>
                </select>
              </div>
            )}

            {accountModal.data.accountType === 'parent' ? (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nama Wali Murid</label>
                  <input
                    required
                    value={accountModal.data.parentName}
                    onChange={(e) =>
                      setAccountModal((m) => ({ ...m, data: { ...m.data, parentName: e.target.value } }))
                    }
                    placeholder="Contoh: Ibu Aminah"
                    style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nama Anak</label>
                  <input
                    required
                    value={accountModal.data.name}
                    onChange={(e) => setAccountModal((m) => ({ ...m, data: { ...m.data, name: e.target.value } }))}
                    placeholder="Contoh: Muhammad Zayd"
                    style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
                  />
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nama Panggilan</label>
                  <input
                    required
                    value={accountModal.data.name}
                    onChange={(e) => setAccountModal((m) => ({ ...m, data: { ...m.data, name: e.target.value } }))}
                    placeholder="Contoh: Bu Siti"
                    style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nama Lengkap & Gelar</label>
                  <input
                    value={accountModal.data.fullName}
                    onChange={(e) => setAccountModal((m) => ({ ...m, data: { ...m.data, fullName: e.target.value } }))}
                    placeholder="Contoh: Siti Nurhaliza, S.Pd."
                    style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
                  />
                </div>
              </>
            )}

            {accountModal.data.accountType !== 'admin' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Kelompok / Kelas</label>
                {accountModal.data.accountType === 'principal' ? (
                  <input
                    disabled
                    readOnly
                    value=""
                    placeholder="Kosong (otomatis untuk Kepala Sekolah)"
                    style={{
                      height: 46,
                      borderRadius: 12,
                      border: '2px solid var(--border-card)',
                      padding: '0 12px',
                      background: 'var(--bg-subtle)',
                      color: 'var(--text-muted)',
                      cursor: 'not-allowed',
                    }}
                  />
                ) : (
                  <select
                    value={accountModal.data.classGroup}
                    onChange={(e) =>
                      setAccountModal((m) => ({ ...m, data: { ...m.data, classGroup: e.target.value } }))
                    }
                    style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px', fontWeight: 700 }}
                  >
                    {CLASS_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nomor HP (untuk masuk)</label>
              <input
                required
                type="tel"
                inputMode="numeric"
                value={accountModal.data.phone}
                onChange={(e) =>
                  setAccountModal((m) => ({
                    ...m,
                    data: { ...m.data, phone: e.target.value.replace(/\D/g, '').slice(0, 15) },
                  }))
                }
                placeholder="08xxxxxxxxxx"
                style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>
                {accountModal.mode === 'create'
                  ? 'PIN 6 Angka'
                  : 'Ubah / Reset PIN 6 Angka (kosongkan jika tidak diubah)'}
              </label>
              <input
                required={accountModal.mode === 'create'}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={accountModal.data.pin}
                onChange={(e) =>
                  setAccountModal((m) => ({
                    ...m,
                    data: { ...m.data, pin: e.target.value.replace(/\D/g, '').slice(0, 6) },
                  }))
                }
                placeholder="6 angka, misal 123456"
                style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
              />
            </div>

            {formError && (
              <div
                role="alert"
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: '#FEE2E2',
                  border: '1.5px solid #DC2626',
                  color: '#991B1B',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                }}
              >
                {formError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button type="button" onClick={() => setAccountModal(null)} className="btn-secondary" style={{ flex: 1 }}>
                Batal
              </button>
              <button type="submit" disabled={saving} className="btn-primary" style={{ flex: 1.3 }}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: TAMBAH / EDIT SISWA */}
      {studentModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Form Data Siswa">
          <form onSubmit={submitStudentModal} className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              {studentModal.mode === 'create' ? 'Tambah Siswa Baru' : 'Edit Data Siswa'}
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nama Lengkap Anak</label>
              <input
                required
                value={studentModal.data.name}
                onChange={(e) => setStudentModal((m) => ({ ...m, data: { ...m.data, name: e.target.value } }))}
                style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Kelompok / Kelas</label>
              <select
                value={studentModal.data.classGroup}
                onChange={(e) => setStudentModal((m) => ({ ...m, data: { ...m.data, classGroup: e.target.value } }))}
                style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px', fontWeight: 700 }}
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nama Wali Murid</label>
              <input
                required
                value={studentModal.data.parentName}
                onChange={(e) => setStudentModal((m) => ({ ...m, data: { ...m.data, parentName: e.target.value } }))}
                style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>Nomor HP Wali Murid</label>
              <input
                required
                type="tel"
                inputMode="numeric"
                value={studentModal.data.phone}
                onChange={(e) =>
                  setStudentModal((m) => ({
                    ...m,
                    data: { ...m.data, phone: e.target.value.replace(/\D/g, '').slice(0, 15) },
                  }))
                }
                style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 800 }}>
                {studentModal.mode === 'create' ? 'PIN 6 Angka Wali' : 'Ubah / Reset PIN 6 Angka (opsional)'}
              </label>
              <input
                required={studentModal.mode === 'create'}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={studentModal.data.pin}
                onChange={(e) =>
                  setStudentModal((m) => ({
                    ...m,
                    data: { ...m.data, pin: e.target.value.replace(/\D/g, '').slice(0, 6) },
                  }))
                }
                placeholder="Kosongkan jika tidak ingin reset PIN"
                style={{ height: 46, borderRadius: 12, border: '2px solid var(--border-input)', padding: '0 12px' }}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.9375rem', fontWeight: 700, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={studentModal.data.attention}
                onChange={(e) => setStudentModal((m) => ({ ...m, data: { ...m.data, attention: e.target.checked } }))}
                style={{ width: 20, height: 20 }}
              />
              Tandai sebagai &ldquo;Perlu Perhatian&rdquo;
            </label>

            {formError && (
              <div
                role="alert"
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: '#FEE2E2',
                  border: '1.5px solid #DC2626',
                  color: '#991B1B',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                }}
              >
                {formError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button type="button" onClick={() => setStudentModal(null)} className="btn-secondary" style={{ flex: 1 }}>
                Batal
              </button>
              <button type="submit" disabled={saving} className="btn-primary" style={{ flex: 1.3 }}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {confirmDelete && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Konfirmasi Hapus">
          <div className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#991B1B' }}>
              Hapus Data?
            </h2>
            <div style={{ fontSize: '0.9375rem', lineHeight: 1.45 }}>
              Apakah Anda yakin ingin menghapus <strong>{confirmDelete.label}</strong>? Tindakan ini tidak dapat dibatalkan.
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setConfirmDelete(null)} className="btn-secondary" style={{ flex: 1 }}>
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={executeConfirmDelete}
                className="btn-primary"
                style={{ flex: 1, background: '#DC2626', color: '#FFFFFF' }}
              >
                {saving ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
