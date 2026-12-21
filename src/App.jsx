import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useUDL } from './context/UDLContext';
import {
  formatPrintDateId,
  getSemesterKeyFromDate,
  parseDateKeyLocal,
  resolveReportTitimangsaDate,
  resolveSigningTeacherName,
  toDateKey,
} from './data/habits';
import { generateSemesterPdf } from './utils/semesterPdf';
import {
  api,
  getCachedData,
  getOfflineQueue,
  getSavedSession,
  pushOfflineQueue,
  saveSession,
  setCachedData,
  setOfflineQueue,
} from './services/api';
import { BottomNav } from './components/BottomNav';
import { MascotGuide } from './components/MascotGuide';
import { UDLScreen } from './components/UDLModal';
import { UDLGuideScreen } from './components/UDLGuideScreen';
import { LoginPage } from './pages/LoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ParentHomePage } from './pages/ParentHomePage';
import { ParentReportPage } from './pages/ParentReportPage';
import { TeacherHomePage } from './pages/TeacherHomePage';
import { TeacherDailyInputPage } from './pages/TeacherDailyInputPage';
import { TeacherSemesterInputPage } from './pages/TeacherSemesterInputPage';
import { MessagesPage } from './pages/MessagesPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';

const EMPTY_DATA = {
  school: null,
  teacherName: 'Guru',
  teacherFullName: '',
  principalName: '',
  driveConfigured: false,
  classTeachers: [],
  teachers: [],
  admins: [],
  students: [],
  reports: {},
  semesterReports: {},
  messages: [],
};

function normalizeBootstrap(data) {
  return {
    school: data.school || null,
    teacherName: data.teacherName || 'Guru',
    teacherFullName: data.teacherFullName || '',
    principalName: data.principalName || '',
    driveConfigured: Boolean(data.driveConfigured),
    classTeachers: Array.isArray(data.classTeachers) ? data.classTeachers : [],
    teachers: Array.isArray(data.teachers) ? data.teachers : [],
    admins: Array.isArray(data.admins) ? data.admins : [],
    students: Array.isArray(data.students) ? data.students : [],
    reports: data.reports || {},
    semesterReports: data.semesterReports || {},
    messages: Array.isArray(data.messages) ? data.messages : [],
  };
}

export function App() {
  const { settings, speak } = useUDL();

  const [session, setSession] = useState(() => getSavedSession());
  const [pathname, setPathname] = useState(() =>
    typeof window === 'undefined' ? '/' : window.location.pathname
  );
  const [boot, setBoot] = useState(() => {
    const saved = getSavedSession();
    const cached = getCachedData();
    if (saved?.user?.id && cached?.ownerId === saved.user.id && cached.school) {
      return {
        school: cached.school,
        teacherName: cached.teacherName || 'Guru',
        teacherFullName: cached.teacherFullName || '',
        principalName: cached.principalName || '',
        driveConfigured: Boolean(cached.driveConfigured),
        classTeachers: Array.isArray(cached.classTeachers) ? cached.classTeachers : [],
        teachers: cached.teachers || [],
        admins: cached.admins || [],
        students: cached.students || [],
        reports: cached.reports || {},
        semesterReports: cached.semesterReports || {},
        messages: cached.messages || [],
      };
    }
    return EMPTY_DATA;
  });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [activeTab, setActiveTab] = useState('home');
  const [dateKey, setDateKey] = useState(() => toDateKey(new Date()));
  const [semesterKey, setSemesterKey] = useState(() => getSemesterKeyFromDate(toDateKey(new Date())));
  const [teacherMode, setTeacherMode] = useState('daily'); // 'daily' | 'semester'
  const [inputStudentId, setInputStudentId] = useState(null);
  const [semesterStudentId, setSemesterStudentId] = useState(null);
  const [reportStudentId, setReportStudentId] = useState(null);
  const [messageStudentId, setMessageStudentId] = useState(null);
  const [messageDraft, setMessageDraft] = useState(null);
  const [showUDL, setShowUDL] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [toast, setToast] = useState('');
  const [lastReadMsgAt, setLastReadMsgAt] = useState(0);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) {
      setLastReadMsgAt(0);
      return;
    }
    try {
      const saved = Number(localStorage.getItem(`erapor_msg_read_${uid}`) || 0);
      setLastReadMsgAt(Number.isFinite(saved) ? saved : 0);
    } catch {
      setLastReadMsgAt(0);
    }
  }, [session?.user?.id]);

  // Tandai pesan sudah dibaca saat membuka tab Pesan
  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid || activeTab !== 'messages') return;
    const latestTs = boot.messages.reduce((max, m) => {
      const ts = new Date(m.createdAt).getTime();
      return Number.isFinite(ts) && ts > max ? ts : max;
    }, Date.now());
    setLastReadMsgAt(latestTs);
    try {
      localStorage.setItem(`erapor_msg_read_${uid}`, String(latestTs));
    } catch {
      // ignore
    }
  }, [activeTab, boot.messages, session?.user?.id]);

  const toastTimer = useRef(null);
  const mutationVersionRef = useRef(0);
  const inflightDayPhotoRef = useRef(new Map());
  const inflightSemDetailRef = useRef(new Map());
  const loadedSemDetailKeysRef = useRef(new Set());
  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3800);
  }, []);

  useEffect(() => {
    const handlePop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const expireSession = useCallback(() => {
    saveSession(null);
    setSession(null);
    setBoot(EMPTY_DATA);
    setInputStudentId(null);
    setSemesterStudentId(null);
    setReportStudentId(null);
    setMessageStudentId(null);
    setActiveTab('home');
    setAuthNotice('Sesi Anda telah berakhir. Silakan masuk kembali.');
  }, []);

  const handleRefreshMessages = useCallback(async () => {
    if (!session?.token || session?.user?.role === 'admin') return;
    try {
      const res = await api.getMessages(session.token);
      if (Array.isArray(res.messages)) {
        setBoot((prev) => ({ ...prev, messages: res.messages }));
      }
    } catch (err) {
      if (err.status === 401) expireSession();
    }
  }, [session?.token, session?.user?.role, expireSession]);

  // Polling ringan setiap 20 detik agar pesan baru masuk otomatis tanpa reload halaman
  useEffect(() => {
    if (!online || !session?.token || !boot.school || session?.user?.role === 'admin') {
      return undefined;
    }
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        handleRefreshMessages();
      }
    }, 20_000);
    return () => clearInterval(timer);
  }, [online, session?.token, session?.user?.role, boot.school, handleRefreshMessages]);

  // Muat data dari server setiap kali sesi/token berubah
  useEffect(() => {
    if (!session?.token) return undefined;
    let cancelled = false;

    (async () => {
      setLoading(true);
      setLoadError('');
      const startVersion = mutationVersionRef.current;
      try {
        const data = await api.bootstrap(session.token);
        if (cancelled) return;
        // Jika pengguna sudah melakukan perubahan (mis. edit nomor HP/akun) saat bootstrap masih berjalan,
        // jangan timpa data terbaru di layar dengan respons bootstrap lama.
        if (mutationVersionRef.current !== startVersion) return;
        const next = normalizeBootstrap(data);
        setBoot(next);
        setCachedData({ ownerId: session.user.id, ...next });
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) {
          expireSession();
          return;
        }
        const cached = getCachedData();
        if (cached && cached.ownerId === session.user.id && cached.school) {
          setBoot({
            school: cached.school,
            teacherName: cached.teacherName || 'Guru',
            teacherFullName: cached.teacherFullName || '',
            principalName: cached.principalName || '',
            driveConfigured: Boolean(cached.driveConfigured),
            classTeachers: Array.isArray(cached.classTeachers) ? cached.classTeachers : [],
            teachers: cached.teachers || [],
            admins: cached.admins || [],
            students: cached.students || [],
            reports: cached.reports || {},
            semesterReports: cached.semesterReports || {},
            messages: cached.messages || [],
          });
          showToast('Mode offline: menampilkan data terakhir yang tersimpan.');
        } else {
          setLoadError(err.message || 'Gagal memuat data dari server.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session?.token, session?.user?.id, expireSession, showToast]);

  // Simpan cache lokal setiap data berubah (untuk mode offline)
  useEffect(() => {
    if (!session?.user?.id || !boot.school) return;
    setCachedData({ ownerId: session.user.id, ...boot });
  }, [boot, session?.user?.id]);

  // Status online/offline
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      showToast('Kembali online.');
    };
    const handleOffline = () => {
      setOnline(false);
      showToast('Anda sedang offline. Perubahan akan disimpan di perangkat.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  // Sinkronisasi antrean offline saat online kembali
  useEffect(() => {
    if (!online || !session?.token || !session?.user?.id || !boot.school) return undefined;
    const uid = session.user.id;
    const pending = getOfflineQueue().filter((item) => item.ownerId === uid);
    if (pending.length === 0) return undefined;

    let cancelled = false;
    (async () => {
      try {
        const payload = pending.map(({ ownerId: _ownerId, ...rest }) => rest);
        await api.syncBatch(session.token, payload);
        if (cancelled) return;
        setOfflineQueue(getOfflineQueue().filter((item) => item.ownerId !== uid));
        showToast(`${payload.length} perubahan offline berhasil disinkronkan.`);
        const data = await api.bootstrap(session.token);
        if (cancelled) return;
        const next = normalizeBootstrap(data);
        setBoot(next);
        setCachedData({ ownerId: uid, ...next });
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) expireSession();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [online, session?.token, session?.user?.id, boot.school, expireSession, showToast]);

  // Baca nyaring otomatis (opsi UDL)
  useEffect(() => {
    if (!settings.autoRead || !session?.user?.id || !boot.school) return;
    if (showUDL) {
      speak('Tampilan dan aksesibilitas. Atur sesuai kebutuhan Anda.');
      return;
    }
    if (showGuide) {
      speak('Prinsip UDL pada E-Laporan dan 7 Kebiasaan Anak Indonesia Hebat.');
      return;
    }
    const user = session.user;
    if ((user.role === 'teacher' || user.role === 'principal') && inputStudentId) {
      speak('Laporan harian anak.');
      return;
    }
    if (activeTab === 'home') {
      if (user.role === 'teacher' || user.role === 'principal') {
        speak(
          `${user.role === 'principal' ? 'Beranda kepala sekolah' : 'Beranda guru'}. ${boot.teacherName}. ${boot.students.length} anak.`
        );
      } else {
        const child = boot.students[0];
        speak(`Beranda wali murid. ${user.name}. ${child ? child.name : ''}.`);
      }
    } else if (activeTab === 'report') {
      speak('Laporan pekan ini.');
    } else if (activeTab === 'messages') {
      speak('Pesan.');
    } else {
      speak('Profil dan pengaturan.');
    }
  }, [
    settings.autoRead,
    activeTab,
    inputStudentId,
    showUDL,
    showGuide,
    session?.token,
    session?.user?.id,
    boot.school,
    boot.teacherName,
    boot.students,
    speak,
  ]);

  const handleLogin = async (payload) => {
    const result = await api.login(payload);
    saveSession(result);
    setAuthNotice('');
    setLoadError('');
    setActiveTab('home');
    setInputStudentId(null);
    setSemesterStudentId(null);
    setReportStudentId(null);
    setMessageStudentId(null);
    loadedSemDetailKeysRef.current.clear();
    setBoot(EMPTY_DATA);
    setSession(result);
  };

  const handleLogout = async () => {
    const token = session?.token;
    if (token) {
      try {
        await api.logout(token);
      } catch {
        // tetap keluar secara lokal walau server tidak terjangkau
      }
    }
    saveSession(null);
    setOfflineQueue([]);
    loadedSemDetailKeysRef.current.clear();
    setSession(null);
    setBoot(EMPTY_DATA);
    setInputStudentId(null);
    setSemesterStudentId(null);
    setReportStudentId(null);
    setMessageStudentId(null);
    setShowUDL(false);
    setShowGuide(false);
    setActiveTab('home');
    setAuthNotice('');
  };

  const updateStudentLocal = (student) => {
    if (!student?.id) return;
    setBoot((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === student.id ? { ...s, ...student } : s)),
    }));
  };

  const applyLocalDayEntry = (item) => {
    setBoot((prev) => {
      const studentReports = { ...(prev.reports[item.studentId] || {}) };
      const existing = studentReports[item.date] || {
        habits: {},
        teacherNote: '',
        updatedAt: new Date().toISOString(),
      };
      const habits = { ...(existing.habits || {}) };
      const nowIso = new Date().toISOString();

      if (item.habitId) {
        const src =
          session?.user?.role === 'teacher' || session?.user?.role === 'principal'
            ? 'teacher'
            : 'parent';
        const prevHabit = habits[item.habitId] || { parent: null, teacher: null, level: 0 };
        const nextHabit = { ...prevHabit };
        if (item.level > 0) {
          nextHabit[src] = {
            level: item.level,
            note: item.note || '',
            photo: item.photo || '',
            filledBy: item.filledBy || prev.teacherName,
            updatedAt: nowIso,
          };
        } else {
          nextHabit[src] = null;
        }
        nextHabit.level = nextHabit.teacher?.level || nextHabit.parent?.level || 0;
        if (!nextHabit.teacher && !nextHabit.parent) {
          delete habits[item.habitId];
        } else {
          habits[item.habitId] = nextHabit;
        }
      }

      const isStaffRole = session?.user?.role === 'teacher' || session?.user?.role === 'principal';
      const teacherNote =
        isStaffRole && typeof item.teacherNote === 'string'
          ? item.teacherNote
          : existing.teacherNote;
      const teacherNoteBy =
        isStaffRole && typeof item.teacherNote === 'string'
          ? item.teacherNote.trim()
            ? item.filledBy || prev.teacherName
            : ''
          : existing.teacherNoteBy || '';

      studentReports[item.date] = { ...existing, habits, teacherNote, teacherNoteBy, updatedAt: nowIso };
      return { ...prev, reports: { ...prev.reports, [item.studentId]: studentReports } };
    });
  };

  const handleSaveHabit = async (item) => {
    if (!session?.token) return;
    mutationVersionRef.current += 1;
    const payload = { ...item, filledBy: session.user.name };
    applyLocalDayEntry(payload);

    try {
      const result = await api.saveReport(session.token, payload);
      if (result.dayEntry) {
        setBoot((prev) => ({
          ...prev,
          reports: {
            ...prev.reports,
            [payload.studentId]: {
              ...(prev.reports[payload.studentId] || {}),
              [payload.date]: result.dayEntry,
            },
          },
        }));
      }
      if (session.user.role === 'parent') {
        showToast('Catatan rumah berhasil disimpan.');
      }
    } catch (err) {
      if (err.status === 401) {
        expireSession();
        return;
      }
      if (err.status) {
        showToast(err.message || 'Gagal menyimpan data. Perubahan dibatalkan.');
        try {
          const data = await api.bootstrap(session.token);
          setBoot(normalizeBootstrap(data));
        } catch {
          // abaikan; data lokal akan dimuat ulang saat muat berikutnya
        }
        return;
      }
      // Gangguan jaringan: simpan ke antrean offline
      pushOfflineQueue({ ownerId: session.user.id, ...payload });
      showToast('Koneksi terputus. Perubahan disimpan di perangkat dan akan disinkronkan otomatis.');
    }
  };

  const handleUploadStudentPhoto = async (studentId, photo) => {
    if (!session?.token) return;
    try {
      const result = await api.updateStudent(session.token, studentId, { photo });
      if (result.student) updateStudentLocal(result.student);
    } catch (err) {
      if (err.status === 401) expireSession();
      else showToast(err.message || 'Gagal menyimpan foto.');
    }
  };

  const handleUpdateReminder = async (studentId, patch) => {
    if (!session?.token) return;
    try {
      const result = await api.updateStudent(session.token, studentId, patch);
      if (result.student) updateStudentLocal(result.student);
    } catch (err) {
      if (err.status === 401) expireSession();
      else showToast(err.message || 'Gagal menyimpan pengaturan pengingat.');
    }
  };

  const handleToggleStudentAttention = async (studentId, nextAttention) => {
    if (!session?.token) return false;
    const prevStudent = boot.students.find((s) => s.id === studentId);
    const prevAttention = Boolean(prevStudent?.attention);
    updateStudentLocal({ id: studentId, attention: Boolean(nextAttention) });
    try {
      const result = await api.updateStudent(session.token, studentId, {
        attention: Boolean(nextAttention),
      });
      if (result.student) updateStudentLocal(result.student);
      const childName = result.student?.name || prevStudent?.name || 'Anak';
      showToast(
        nextAttention
          ? `${childName} ditandai Perlu Perhatian.`
          : `Tanda Perlu Perhatian untuk ${childName} dilepas.`
      );
      return true;
    } catch (err) {
      updateStudentLocal({ id: studentId, attention: prevAttention });
      if (err.status === 401) expireSession();
      else showToast(err.message || 'Gagal memperbarui status perhatian anak.');
      return false;
    }
  };

  const handleChangeOwnPin = async ({ currentPin, newPin }) => {
    if (!session?.token) throw new Error('Sesi tidak aktif.');
    try {
      const result = await api.changePin(session.token, { currentPin, newPin });
      showToast('PIN berhasil diperbarui. Gunakan PIN baru untuk masuk berikutnya.');
      return result;
    } catch (err) {
      if (err.status === 401) {
        expireSession();
      }
      throw err;
    }
  };

  const handleSendMessage = async (payload) => {
    if (!session?.token) return false;
    try {
      const result = await api.sendMessage(session.token, payload);
      if (result.message) {
        setBoot((prev) => ({ ...prev, messages: [...prev.messages, result.message] }));
      }
      return true;
    } catch (err) {
      if (err.status === 401) expireSession();
      else showToast(err.message || 'Gagal mengirim pesan.');
      return false;
    }
  };

  const handleSaveSemesterReport = async (payload) => {
    if (!session?.token) return false;
    mutationVersionRef.current += 1;
    try {
      const result = await api.saveSemesterReport(session.token, payload);
      if (result.semesterEntry) {
        setBoot((prev) => ({
          ...prev,
          semesterReports: {
            ...prev.semesterReports,
            [payload.studentId]: {
              ...(prev.semesterReports[payload.studentId] || {}),
              [payload.semesterKey]: result.semesterEntry,
            },
          },
        }));
      }
      showToast('Rekap semester berhasil disimpan.');
      return true;
    } catch (err) {
      if (err.status === 401) expireSession();
      else showToast(err.message || 'Gagal menyimpan rekap semester.');
      return false;
    }
  };

  const handleOpenInAppMessage = useCallback(({ studentId, draftText = '' }) => {
    if (!studentId) return;
    setInputStudentId(null);
    setSemesterStudentId(null);
    setMessageStudentId(studentId);
    if (draftText) {
      setMessageDraft({ studentId, text: draftText });
    }
    setActiveTab('messages');
  }, []);

  const handleEnsureDayPhotos = useCallback(
    async (studentId, targetDate) => {
      if (!session?.token || !studentId || !targetDate) return null;
      if (session?.user?.role === 'parent' || session?.user?.role === 'admin') return null;

      const existing = boot.reports[studentId]?.[targetDate];
      if (existing?.photosLoaded) return existing;
      const anyHasPhoto = existing?.habits
        ? Object.values(existing.habits).some(
            (h) =>
              (h?.teacher?.hasPhoto && !h?.teacher?.photo) ||
              (h?.parent?.hasPhoto && !h?.parent?.photo)
          )
        : false;
      if (!anyHasPhoto) return existing || null;

      const key = `${studentId}|${targetDate}`;
      if (inflightDayPhotoRef.current.has(key)) {
        return inflightDayPhotoRef.current.get(key);
      }

      const promise = api
        .getDayReport(session.token, studentId, targetDate)
        .then((res) => {
          if (res?.dayEntry) {
            setBoot((prev) => ({
              ...prev,
              reports: {
                ...prev.reports,
                [studentId]: {
                  ...(prev.reports[studentId] || {}),
                  [targetDate]: res.dayEntry,
                },
              },
            }));
            return res.dayEntry;
          }
          return null;
        })
        .catch((err) => {
          if (err?.status === 401) expireSession();
          return null;
        })
        .finally(() => {
          inflightDayPhotoRef.current.delete(key);
        });

      inflightDayPhotoRef.current.set(key, promise);
      return promise;
    },
    [session?.token, session?.user?.role, boot.reports, expireSession]
  );

  const handleEnsureSemesterDetail = useCallback(
    async (studentId, targetSemKey, { force = false } = {}) => {
      if (!session?.token || !studentId || !targetSemKey) return null;
      if (session?.user?.role === 'parent' || session?.user?.role === 'admin') {
        return boot.semesterReports[studentId]?.[targetSemKey] || null;
      }

      const key = `${studentId}|${targetSemKey}`;
      const existing = boot.semesterReports[studentId]?.[targetSemKey];
      if (!force && existing?.photosLoaded && loadedSemDetailKeysRef.current.has(key)) {
        return existing;
      }
      if (inflightSemDetailRef.current.has(key)) {
        return inflightSemDetailRef.current.get(key);
      }

      const promise = api
        .getSemesterDetail(session.token, studentId, targetSemKey)
        .then((res) => {
          loadedSemDetailKeysRef.current.add(key);
          setBoot((prev) => {
            const nextSem = res?.semesterEntry
              ? {
                  ...prev.semesterReports,
                  [studentId]: {
                    ...(prev.semesterReports[studentId] || {}),
                    [targetSemKey]: res.semesterEntry,
                  },
                }
              : prev.semesterReports;

            let nextReports = prev.reports;
            if (Array.isArray(res?.dailyPhotos) && res.dailyPhotos.length > 0) {
              const stuRep = { ...(prev.reports[studentId] || {}) };
              for (const dp of res.dailyPhotos) {
                const dayObj = stuRep[dp.dateKey]
                  ? { ...stuRep[dp.dateKey], habits: { ...(stuRep[dp.dateKey].habits || {}) } }
                  : { habits: {}, teacherNote: '', teacherNoteBy: '', updatedAt: new Date().toISOString() };
                const prevHabit = dayObj.habits[dp.habitId] || { parent: null, teacher: null, level: 0 };
                const prevSrc = prevHabit[dp.source] || { level: 0, note: '', filledBy: '' };
                dayObj.habits[dp.habitId] = {
                  ...prevHabit,
                  [dp.source]: {
                    ...prevSrc,
                    note: prevSrc.note || dp.note || '',
                    photo: dp.photo,
                    hasPhoto: true,
                  },
                };
                stuRep[dp.dateKey] = dayObj;
              }
              nextReports = { ...prev.reports, [studentId]: stuRep };
            }

            return { ...prev, semesterReports: nextSem, reports: nextReports };
          });
          return res?.semesterEntry || null;
        })
        .catch((err) => {
          if (err?.status === 401) expireSession();
          return null;
        })
        .finally(() => {
          inflightSemDetailRef.current.delete(key);
        });

      inflightSemDetailRef.current.set(key, promise);
      return promise;
    },
    [session?.token, session?.user?.role, boot.semesterReports, expireSession]
  );

  const handleArchiveSemesterToDrive = async ({
    student,
    semesterKey: targetSemKey,
    silent = false,
    teacherOnly = false,
  }) => {
    if (!session?.token || !student) return { ok: false, error: 'Sesi atau data anak tidak valid.' };
    try {
      let semEntry = boot.semesterReports[student.id]?.[targetSemKey] || {
        habits: {},
        teacherNote: '',
        teacherNoteBy: '',
        parentNote: '',
        teacherPhotos: [],
        parentPhotos: [],
      };
      if (
        !semEntry.photosLoaded &&
        ((semEntry.teacherPhotoCount || 0) > 0 || (semEntry.parentPhotoCount || 0) > 0)
      ) {
        const detailed = await handleEnsureSemesterDetail(student.id, targetSemKey);
        if (detailed) semEntry = detailed;
      }
      const publishedDate = resolveReportTitimangsaDate({
        school: boot.school,
        semesterKey: targetSemKey,
      });
      const teacherSignName = resolveSigningTeacherName({
        period: 'semester',
        student,
        semesterEntry: semEntry,
        classTeachers: boot.classTeachers,
        fallbackName: session.user.role === 'teacher' ? boot.teacherFullName || session.user.name : '',
      });
      const pdf = await generateSemesterPdf({
        school: boot.school,
        student,
        semesterKey: targetSemKey,
        semesterEntry: semEntry,
        principalName: boot.principalName,
        teacherSignName,
        publishedDate,
        teacherOnly,
      });

      const res = await api.uploadSemesterPdfToDrive(session.token, {
        studentId: student.id,
        semesterKey: targetSemKey,
        publishedDate,
        pdfBase64: pdf.pdfBase64,
        teacherOnlyConfirmed: Boolean(teacherOnly),
      });

      if (res.semesterEntry) {
        setBoot((prev) => ({
          ...prev,
          semesterReports: {
            ...prev.semesterReports,
            [student.id]: {
              ...(prev.semesterReports[student.id] || {}),
              [targetSemKey]: res.semesterEntry,
            },
          },
        }));
      }
      if (!silent) {
        showToast(`PDF ${res.drive?.fileName || pdf.fileName} berhasil disimpan ke Google Drive.`);
      }
      return { ok: true, drive: res.drive };
    } catch (err) {
      if (err.status === 401) expireSession();
      const msg = err.message || 'Gagal mengunggah PDF ke Google Drive.';
      if (!silent) showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const handleOpenUDL = () => setShowUDL(true);
  const handleOpenGuide = () => setShowGuide(true);

  const handleAdminCreateAccount = async (payload) => {
    try {
      mutationVersionRef.current += 1;
      const res = await api.adminCreateAccount(session.token, payload);
      if (res.account) {
        if (payload.accountType === 'admin') {
          setBoot((p) => ({ ...p, admins: [...p.admins, res.account] }));
        } else if (payload.accountType === 'teacher' || payload.accountType === 'principal') {
          setBoot((p) => ({ ...p, teachers: [...p.teachers, res.account] }));
        }
      } else if (res.student) {
        setBoot((p) => ({ ...p, students: [...p.students, res.student] }));
      }
      showToast('Akun baru berhasil dibuat.');
    } catch (err) {
      if (err.status === 401) expireSession();
      throw err;
    }
  };

  const handleAdminUpdateAccount = async (accountType, id, patch) => {
    try {
      mutationVersionRef.current += 1;
      const res = await api.adminUpdateAccount(session.token, accountType, id, patch);
      if (res.account) {
        if (accountType === 'admin') {
          setBoot((p) => ({ ...p, admins: p.admins.map((a) => (a.id === id ? res.account : a)) }));
        } else if (accountType === 'teacher' || accountType === 'principal') {
          setBoot((p) => ({ ...p, teachers: p.teachers.map((t) => (t.id === id ? res.account : t)) }));
        }
      } else if (res.student) {
        setBoot((p) => ({ ...p, students: p.students.map((s) => (s.id === id ? res.student : s)) }));
      }
      showToast('Perubahan akun berhasil disimpan.');
    } catch (err) {
      if (err.status === 401) expireSession();
      throw err;
    }
  };

  const handleAdminDeleteAccount = async (accountType, id) => {
    try {
      mutationVersionRef.current += 1;
      await api.adminDeleteAccount(session.token, accountType, id);
      if (accountType === 'admin') {
        setBoot((p) => ({ ...p, admins: p.admins.filter((a) => a.id !== id) }));
      } else if (accountType === 'teacher' || accountType === 'principal') {
        setBoot((p) => ({ ...p, teachers: p.teachers.filter((t) => t.id !== id) }));
      } else {
        setBoot((p) => ({ ...p, students: p.students.filter((s) => s.id !== id) }));
      }
      showToast('Akun berhasil dihapus.');
    } catch (err) {
      if (err.status === 401) expireSession();
      throw err;
    }
  };

  const handleAdminCreateStudent = async (payload) => {
    try {
      mutationVersionRef.current += 1;
      const res = await api.adminCreateStudent(session.token, payload);
      if (res.student) {
        setBoot((p) => ({ ...p, students: [...p.students, res.student] }));
      }
      showToast('Data siswa baru berhasil ditambahkan.');
    } catch (err) {
      if (err.status === 401) expireSession();
      throw err;
    }
  };

  const handleAdminUpdateStudent = async (id, patch) => {
    try {
      mutationVersionRef.current += 1;
      const res = await api.adminUpdateStudent(session.token, id, patch);
      if (res.student) {
        setBoot((p) => ({ ...p, students: p.students.map((s) => (s.id === id ? res.student : s)) }));
      }
      showToast('Data siswa berhasil diperbarui.');
    } catch (err) {
      if (err.status === 401) expireSession();
      throw err;
    }
  };

  const handleAdminDeleteStudent = async (id) => {
    try {
      mutationVersionRef.current += 1;
      await api.adminDeleteStudent(session.token, id);
      setBoot((p) => ({ ...p, students: p.students.filter((s) => s.id !== id) }));
      showToast('Data siswa berhasil dihapus.');
    } catch (err) {
      if (err.status === 401) expireSession();
      throw err;
    }
  };

  const handleAdminUpdateSchoolSettings = async (patch = {}) => {
    const body = {};
    if (typeof patch.dailyReminderEnabled === 'boolean') {
      body.dailyReminderEnabled = patch.dailyReminderEnabled;
    }
    if (typeof patch.reportDate === 'string') {
      body.reportDate = patch.reportDate.trim();
    }
    try {
      mutationVersionRef.current += 1;
      const res = await api.adminUpdateSchoolSettings(session.token, body);
      if (res.school) {
        setBoot((p) => ({ ...p, school: { ...(p.school || {}), ...res.school } }));
      }
      if (typeof body.reportDate === 'string') {
        if (body.reportDate) {
          showToast(
            `Titimangsa PDF diatur ke ${formatPrintDateId(parseDateKeyLocal(body.reportDate))}.`
          );
        } else {
          showToast('Titimangsa PDF dikembalikan ke mode otomatis tanggal 23 sesuai semester.');
        }
      } else if (typeof body.dailyReminderEnabled === 'boolean') {
        showToast(
          body.dailyReminderEnabled
            ? 'Pengingat Lembut Harian diaktifkan untuk seluruh Wali Murid.'
            : 'Pengingat Lembut Harian disembunyikan dari akun Wali Murid.'
        );
      }
      return res;
    } catch (err) {
      if (err.status === 401) expireSession();
      else showToast(err.message || 'Gagal menyimpan pengaturan sekolah.');
      throw err;
    }
  };

  const isAdminRoute = pathname.replace(/\/+$/, '') === '/login/admin';

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  let content;

  if (showUDL) {
    content = <UDLScreen onBack={() => setShowUDL(false)} />;
  } else if (showGuide) {
    content = <UDLGuideScreen onBack={() => setShowGuide(false)} />;
  } else if (!session?.token) {
    content = (
      <>
        {authNotice && (
          <div
            role="alert"
            style={{
              margin: '12px 20px 0',
              padding: '10px 14px',
              borderRadius: 12,
              background: '#FEE2E2',
              border: '2px solid #DC2626',
              color: '#991B1B',
              fontSize: '0.875rem',
              fontWeight: 700,
            }}
          >
            {authNotice}
          </div>
        )}
        {isAdminRoute ? (
          <AdminLoginPage onLogin={handleLogin} onOpenUDL={handleOpenUDL} />
        ) : (
          <LoginPage onLogin={handleLogin} onOpenUDL={handleOpenUDL} />
        )}
      </>
    );
  } else if (!boot.school) {
    content = (
      <div
        className="scroll-content"
        style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 16 }}
      >
        {loadError ? (
          <>
            <div role="alert" style={{ fontSize: '1rem', fontWeight: 700, color: '#991B1B' }}>
              {loadError}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-secondary" onClick={handleLogout}>
                Keluar
              </button>
              <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
                Coba lagi
              </button>
            </div>
          </>
        ) : (
          <div role="status" style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            Memuat data...
          </div>
        )}
      </div>
    );
  } else {
    const user = session.user;
    const role = user.role;
    const student = boot.students[0];

    if ((role === 'teacher' || role === 'principal') && semesterStudentId) {
      const targetStudent = boot.students.find((s) => s.id === semesterStudentId);
      content = targetStudent ? (
        <TeacherSemesterInputPage
          user={user}
          school={boot.school}
          student={targetStudent}
          reports={boot.reports}
          semesterReports={boot.semesterReports}
          semesterKey={semesterKey}
          onChangeSemesterKey={setSemesterKey}
          principalName={boot.principalName}
          teacherFullName={boot.teacherFullName}
          classTeachers={boot.classTeachers}
          driveConfigured={boot.driveConfigured}
          dateKey={dateKey}
          onBack={() => setSemesterStudentId(null)}
          onSaveSemesterReport={handleSaveSemesterReport}
          onArchiveSemesterToDrive={handleArchiveSemesterToDrive}
          onToggleAttention={handleToggleStudentAttention}
          onOpenInAppMessage={handleOpenInAppMessage}
          onEnsureSemesterDetail={handleEnsureSemesterDetail}
        />
      ) : (
        <div className="scroll-content">
          <div className="card-surface" style={{ padding: 16 }}>
            Data anak tidak ditemukan.
            <button type="button" className="btn-primary" onClick={() => setSemesterStudentId(null)} style={{ marginTop: 12 }}>
              Kembali
            </button>
          </div>
        </div>
      );
    } else if ((role === 'teacher' || role === 'principal') && inputStudentId) {
      const targetStudent = boot.students.find((s) => s.id === inputStudentId);
      content = targetStudent ? (
        <TeacherDailyInputPage
          user={user}
          student={targetStudent}
          reports={boot.reports}
          dateKey={dateKey}
          onBack={() => setInputStudentId(null)}
          onSaveHabit={handleSaveHabit}
          onToggleAttention={handleToggleStudentAttention}
          onEnsureDayPhotos={handleEnsureDayPhotos}
          isOnline={online}
        />
      ) : (
        <div className="scroll-content">
          <div className="card-surface" style={{ padding: 16 }}>
            Data anak tidak ditemukan.
            <button type="button" className="btn-primary" onClick={() => setInputStudentId(null)} style={{ marginTop: 12 }}>
              Kembali
            </button>
          </div>
        </div>
      );
    } else {
      let page;
      if (role === 'admin') {
        if (activeTab === 'settings') {
          page = (
            <ProfileSettingsPage
              user={user}
              school={boot.school}
              onUpdateSchoolSettings={handleAdminUpdateSchoolSettings}
              onChangePin={handleChangeOwnPin}
              onOpenUDL={handleOpenUDL}
              onOpenGuide={handleOpenGuide}
              onLogout={handleLogout}
            />
          );
        } else {
          page = (
            <AdminDashboardPage
              user={user}
              school={boot.school}
              teachers={boot.teachers}
              admins={boot.admins}
              students={boot.students}
              reports={boot.reports}
              semesterReports={boot.semesterReports}
              dateKey={dateKey}
              semesterKey={semesterKey}
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              onCreateAccount={handleAdminCreateAccount}
              onUpdateAccount={handleAdminUpdateAccount}
              onDeleteAccount={handleAdminDeleteAccount}
              onCreateStudent={handleAdminCreateStudent}
              onUpdateStudent={handleAdminUpdateStudent}
              onDeleteStudent={handleAdminDeleteStudent}
              onUpdateSchoolSettings={handleAdminUpdateSchoolSettings}
            />
          );
        }
      } else if (role === 'parent') {
        if (activeTab === 'report') {
          page = (
            <ParentReportPage
              school={boot.school}
              student={student}
              teacherName={boot.teacherName}
              principalName={boot.principalName}
              classTeachers={boot.classTeachers}
              reports={boot.reports}
              semesterReports={boot.semesterReports}
              dateKey={dateKey}
              onSaveSemesterReport={handleSaveSemesterReport}
            />
          );
        } else if (activeTab === 'messages') {
          page = (
            <MessagesPage
              user={user}
              teacherName={boot.teacherName}
              classTeachers={boot.classTeachers}
              students={boot.students}
              messages={boot.messages}
              selectedStudentId={student?.id}
              onSelectStudent={() => {}}
              onSendMessage={handleSendMessage}
              onRefreshMessages={handleRefreshMessages}
            />
          );
        } else if (activeTab === 'profile') {
          page = (
            <ProfileSettingsPage
              user={user}
              school={boot.school}
              student={student}
              onUpdateReminder={handleUpdateReminder}
              onChangePin={handleChangeOwnPin}
              onOpenUDL={handleOpenUDL}
              onOpenGuide={handleOpenGuide}
              onLogout={handleLogout}
            />
          );
        } else {
          page = student ? (
            <ParentHomePage
              user={user}
              school={boot.school}
              student={student}
              teacherName={boot.teacherName}
              reports={boot.reports}
              dateKey={dateKey}
              onChangeDate={setDateKey}
              onSaveHabit={handleSaveHabit}
              onUploadStudentPhoto={handleUploadStudentPhoto}
              onOpenMessages={() => setActiveTab('messages')}
            />
          ) : (
            <div className="scroll-content">
              <div className="card-surface" style={{ padding: 16 }}>
                Data anak belum tersedia.
              </div>
            </div>
          );
        }
      } else if (activeTab === 'report') {
        page = (
          <ParentReportPage
            viewerRole={role}
            school={boot.school}
            students={boot.students}
            selectedStudentId={reportStudentId || student?.id}
            onSelectStudent={setReportStudentId}
            teacherName={boot.teacherName}
            teacherFullName={boot.teacherFullName}
            principalName={boot.principalName}
            classTeachers={boot.classTeachers}
            driveConfigured={boot.driveConfigured}
            reports={boot.reports}
            semesterReports={boot.semesterReports}
            dateKey={dateKey}
            onSaveSemesterReport={handleSaveSemesterReport}
            onArchiveSemesterToDrive={handleArchiveSemesterToDrive}
            onOpenInAppMessage={handleOpenInAppMessage}
            onEnsureDayPhotos={handleEnsureDayPhotos}
            onEnsureSemesterDetail={handleEnsureSemesterDetail}
          />
        );
      } else if (activeTab === 'messages') {
        page = (
          <MessagesPage
            user={user}
            teacherName={boot.teacherName}
            students={boot.students}
            messages={boot.messages}
            selectedStudentId={messageStudentId || student?.id}
            onSelectStudent={setMessageStudentId}
            onSendMessage={handleSendMessage}
            onRefreshMessages={handleRefreshMessages}
            initialDraft={messageDraft}
            onConsumeDraft={() => setMessageDraft(null)}
          />
        );
      } else if (activeTab === 'settings') {
        page = (
          <ProfileSettingsPage
            user={user}
            school={boot.school}
            onChangePin={handleChangeOwnPin}
            onOpenUDL={handleOpenUDL}
            onOpenGuide={handleOpenGuide}
            onLogout={handleLogout}
          />
        );
      } else {
        page = (
          <TeacherHomePage
            user={user}
            school={boot.school}
            students={boot.students}
            reports={boot.reports}
            semesterReports={boot.semesterReports}
            driveConfigured={boot.driveConfigured}
            mode={teacherMode}
            onChangeMode={setTeacherMode}
            dateKey={dateKey}
            onChangeDate={setDateKey}
            semesterKey={semesterKey}
            onChangeSemesterKey={setSemesterKey}
            onSelectStudentForInput={setInputStudentId}
            onSelectStudentForSemester={setSemesterStudentId}
            onArchiveSemesterToDrive={handleArchiveSemesterToDrive}
            onToggleAttention={handleToggleStudentAttention}
            onOpenInAppMessage={handleOpenInAppMessage}
          />
        );
      }

      const unreadCount =
        role === 'admin' || activeTab === 'messages'
          ? 0
          : boot.messages.filter((m) => {
              if (m.senderRole === role) return false;
              const ts = new Date(m.createdAt).getTime();
              return Number.isFinite(ts) && ts > lastReadMsgAt;
            }).length;

      content = (
        <>
          {!online && (
            <div
              role="status"
              style={{
                margin: '10px 20px 0',
                padding: '8px 12px',
                borderRadius: 12,
                background: 'var(--bg-amber)',
                color: 'var(--text-amber)',
                fontSize: '0.8125rem',
                fontWeight: 800,
                textAlign: 'center',
              }}
            >
              Mode offline · perubahan akan disinkronkan saat online
            </div>
          )}
          {page}
          <BottomNav role={role} activeTab={activeTab} onChangeTab={setActiveTab} unreadCount={unreadCount} />
        </>
      );
    }
  }

  const isWideAdmin = session?.user?.role === 'admin' && !showUDL && !showGuide;
  const hasVisibleBottomNav = Boolean(
    session?.token &&
      boot.school &&
      !showUDL &&
      !showGuide &&
      !((session.user.role === 'teacher' || session.user.role === 'principal') && (inputStudentId || semesterStudentId))
  );

  return (
    <div className="app-viewport">
      <div className={`app-shell${isWideAdmin ? ' wide-shell' : ''}`}>
        {content}
        <MascotGuide
          hasBottomNav={hasVisibleBottomNav}
          onMessages={hasVisibleBottomNav && activeTab === 'messages'}
          onSettings={hasVisibleBottomNav && (activeTab === 'settings' || activeTab === 'profile')}
          userName={session?.user?.name || ''}
          role={session?.user?.role || ''}
        />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              bottom: 92,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 80,
              width: 'calc(100% - 40px)',
              maxWidth: 420,
              background: '#1F2937',
              color: '#FFFFFF',
              padding: '10px 14px',
              borderRadius: 14,
              fontSize: '0.875rem',
              fontWeight: 700,
              textAlign: 'center',
              boxShadow: '0 6px 20px rgba(0,0,0,0.25)',
            }}
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
