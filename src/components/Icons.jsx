import React from 'react';

function renderIllustratedIcon(name, color, strokeWidth) {
  switch (name) {
    // =========================================================================
    // 7 KEBIASAAN ANAK INDONESIA HEBAT — Ilustrasi Khusus TK/PAUD Berlapis
    // =========================================================================

    case 'sun':
      // Bangun Pagi: Matahari tersenyum terbit di atas bukit pagi dengan sinar hangat
      return (
        <>
          {/* Sinar matahari panjang & pendek */}
          <path
            d="M12 2.4v2.3M5.4 5.4l1.6 1.6M18.6 5.4l-1.6 1.6M2.8 12.2h2.2M19 12.2h2.2"
            stroke="#D97706"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="8.3" cy="3.8" r="0.9" fill="#F59E0B" />
          <circle cx="15.7" cy="3.8" r="0.9" fill="#F59E0B" />
          {/* Badan matahari hangat */}
          <circle cx="12" cy="13" r="5.3" fill="#FBBF24" stroke="#B45309" strokeWidth="1.6" />
          {/* Kilau lembut */}
          <path d="M9.6 10.6a3 3 0 0 1 2.6-1.3" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
          {/* Pipi & senyum ceria */}
          <circle cx="10.2" cy="12.6" r="0.65" fill="#78350F" />
          <circle cx="13.8" cy="12.6" r="0.65" fill="#78350F" />
          <circle cx="9.2" cy="13.7" r="0.7" fill="#FB7185" opacity="0.65" />
          <circle cx="14.8" cy="13.7" r="0.7" fill="#FB7185" opacity="0.65" />
          <path d="M10.7 14.1c.6.7 2 .7 2.6 0" stroke="#78350F" strokeWidth="1.2" strokeLinecap="round" />
          {/* Bukit pagi hijau lembut */}
          <path
            d="M2.5 19.6c2.6-2.5 5.9-3.6 9.5-3.6s6.9 1.1 9.5 3.6H2.5z"
            fill="#34D399"
            stroke="#047857"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      );

    case 'dome':
      // Beribadah: Kubah masjid ramah anak dengan bulan sabit emas & gerbang hangat
      return (
        <>
          {/* Bintang kecil di langit */}
          <path d="M19.3 4.2l.45 1 .95.45-.95.45-.45 1-.45-1-.95-.45.95-.45z" fill="#F59E0B" />
          {/* Bulan sabit emas di puncak */}
          <path
            d="M12.6 2.1a1.9 1.9 0 1 0 1.4 3.1 1.45 1.45 0 1 1-1.4-3.1z"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="0.7"
          />
          <path d="M12 5v1.3" stroke="#B45309" strokeWidth="1.5" strokeLinecap="round" />
          {/* Menara kecil kiri & kanan */}
          <rect x="3.2" y="12.2" width="3.1" height="8.3" rx="1" fill="#A7F3D0" stroke="#065F46" strokeWidth="1.4" />
          <path d="M3.2 12.2c0-1.3 1.55-2.2 1.55-2.2s1.55.9 1.55 2.2z" fill="#10B981" stroke="#065F46" strokeWidth="1.3" />
          <rect x="17.7" y="12.2" width="3.1" height="8.3" rx="1" fill="#A7F3D0" stroke="#065F46" strokeWidth="1.4" />
          <path d="M17.7 12.2c0-1.3 1.55-2.2 1.55-2.2s1.55.9 1.55 2.2z" fill="#10B981" stroke="#065F46" strokeWidth="1.3" />
          {/* Kubah utama */}
          <path
            d="M6.4 13c0-3.7 2.5-6.4 5.6-6.8 3.1.4 5.6 3.1 5.6 6.8z"
            fill="#10B981"
            stroke="#065F46"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Kilau kubah */}
          <path d="M9.1 11.2c.3-1.6 1.2-2.8 2.4-3.3" stroke="#D1FAE5" strokeWidth="1.3" strokeLinecap="round" />
          {/* Dinding utama */}
          <rect x="6.4" y="13" width="11.2" height="7.5" fill="#ECFDF5" stroke="#065F46" strokeWidth="1.5" />
          {/* Pintu lengkung hangat */}
          <path
            d="M10 20.5v-3.4a2 2 0 0 1 4 0v3.4z"
            fill="#FBBF24"
            stroke="#065F46"
            strokeWidth="1.4"
          />
          <path d="M2.2 20.5h19.6" stroke="#065F46" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'ball':
      // Berolahraga: Bola ceria memantul dengan garis gerak dinamis
      return (
        <>
          {/* Bayangan pantulan */}
          <ellipse cx="12" cy="21" rx="5.4" ry="1.3" fill="#93C5FD" opacity="0.7" />
          {/* Garis gerak ceria */}
          <path d="M3.2 6.8c1-1.3 2.2-2.2 3.4-2.6" stroke="#3B82F6" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M20.8 6.8c-1-1.3-2.2-2.2-3.4-2.6" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
          {/* Badan bola */}
          <circle cx="12" cy="11.5" r="7.4" fill="#60A5FA" stroke="#1E40AF" strokeWidth="1.6" />
          {/* Panel warna kontras */}
          <path
            d="M12 4.1c2.5 2 3.6 4.7 3.6 7.4s-1.1 5.4-3.6 7.4c-2.5-2-3.6-4.7-3.6-7.4S9.5 6.1 12 4.1z"
            fill="#EFF6FF"
            stroke="#1E40AF"
            strokeWidth="1.4"
          />
          <path d="M4.8 11.5h14.4" stroke="#1E40AF" strokeWidth="1.4" />
          {/* Bintang energi kecil di tengah */}
          <circle cx="12" cy="11.5" r="2.1" fill="#FBBF24" stroke="#1E40AF" strokeWidth="1.3" />
          {/* Kilau bola */}
          <path d="M7.6 7.4a5.2 5.2 0 0 1 2.2-1.6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'apple':
      // Makan Sehat & Bergizi: Apel segar mengilap dengan daun hijau & kilau ceria
      return (
        <>
          {/* Tangkai */}
          <path d="M12.1 7.4c-.1-1.9.7-3.4 2.1-4.3" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" />
          {/* Daun hijau segar */}
          <path
            d="M12.5 6.8c.5-2.6 3.1-3.9 5.5-3.2-.4 2.6-2.8 4-5.5 3.2z"
            fill="#22C55E"
            stroke="#166534"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Badan apel bulat mengilap */}
          <path
            d="M12 8.2c-1.8-1.5-5.6-.9-6.6 2.5-1.1 3.7 1.3 9.4 4.4 10.1 1 .2 1.6-.6 2.2-.6s1.2.8 2.2.6c3.1-.7 5.5-6.4 4.4-10.1-1-3.4-4.8-4-6.6-2.5z"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Bayangan hangat di sisi kanan */}
          <path
            d="M15.8 9.2c1.5 1.5 1.8 5.2.3 8.1-.5 1-1.3 1.8-2.1 2"
            stroke="#E11D48"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.45"
          />
          {/* Kilau putih segar */}
          <path d="M8.3 11.2c-.3 1.4-.1 3 .6 4.1" stroke="#FFF1F2" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="9.2" cy="9.6" r="0.7" fill="#FFF1F2" />
        </>
      );

    case 'book':
      // Gemar Belajar: Buku cerita terbuka dengan bintang imajinasi bersinar di atasnya
      return (
        <>
          {/* Kilau imajinasi di atas buku */}
          <path
            d="M12 2.4l.85 2.1 2.1.85-2.1.85-.85 2.1-.85-2.1-2.1-.85 2.1-.85z"
            fill="#FBBF24"
            stroke="#B45309"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <circle cx="7.4" cy="4.6" r="0.9" fill="#A78BFA" />
          <circle cx="16.8" cy="4.8" r="0.8" fill="#34D399" />
          {/* Sampul ungu luar */}
          <path
            d="M2.8 10.3c3-.6 6.2.1 9.2 1.8 3-1.7 6.2-2.4 9.2-1.8v9.4c-3-.6-6.2.1-9.2 1.8-3-1.7-6.2-2.4-9.2-1.8z"
            fill="#A78BFA"
            stroke="#4C1D95"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Halaman kiri & kanan krem hangat */}
          <path
            d="M4.2 9.4c2.6-.5 5.4.2 7.8 1.9v8.5c-2.4-1.5-5.2-2.1-7.8-1.6z"
            fill="#FFFBEB"
            stroke="#5B21B6"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M19.8 9.4c-2.6-.5-5.4.2-7.8 1.9v8.5c2.4-1.5 5.2-2.1 7.8-1.6z"
            fill="#F5F3FF"
            stroke="#5B21B6"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Garis tulisan mini */}
          <path d="M6.2 12.6l3.4.7M6.2 15.2l3.4.7M17.8 12.6l-3.4.7M17.8 15.2l-3.4.7" stroke="#7C3AED" strokeWidth="1.3" strokeLinecap="round" />
        </>
      );

    case 'people':
      // Bermasyarakat: Dua anak ceria berdampingan dengan hati kasih sayang di tengah
      return (
        <>
          {/* Hati persahabatan di atas tengah */}
          <path
            d="M12 7.7c-1.4-1.4-3.3-.4-3.1 1.1.2 1.5 3.1 3.1 3.1 3.1s2.9-1.6 3.1-3.1c.2-1.5-1.7-2.5-3.1-1.1z"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Anak kiri */}
          <circle cx="6.8" cy="9.4" r="2.7" fill="#FDE68A" stroke="#0F766E" strokeWidth="1.5" />
          <path
            d="M2.6 20c.3-3.5 2-5.4 4.2-5.4s3.9 1.9 4.2 5.4z"
            fill="#2DD4BF"
            stroke="#0F766E"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Anak kanan */}
          <circle cx="17.2" cy="9.4" r="2.7" fill="#FED7AA" stroke="#0F766E" strokeWidth="1.5" />
          <path
            d="M13 20c.3-3.5 2-5.4 4.2-5.4s3.9 1.9 4.2 5.4z"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Mata senyum mini */}
          <circle cx="6" cy="9.3" r="0.45" fill="#134E4A" />
          <circle cx="7.6" cy="9.3" r="0.45" fill="#134E4A" />
          <circle cx="16.4" cy="9.3" r="0.45" fill="#7C2D12" />
          <circle cx="18" cy="9.3" r="0.45" fill="#7C2D12" />
        </>
      );

    case 'moon':
      // Tidur Cepat: Bulan sabit hangat beralas awan lembut & bintang berkelip
      return (
        <>
          {/* Bintang berkelip */}
          <path d="M17.2 4l.55 1.3 1.3.55-1.3.55-.55 1.3-.55-1.3-1.3-.55 1.3-.55z" fill="#FBBF24" />
          <circle cx="19.6" cy="10.2" r="0.95" fill="#93C5FD" />
          {/* Bulan sabit emas-indigo */}
          <path
            d="M14.2 3.8a6.8 6.8 0 1 0 5.5 10.6 5.4 5.4 0 1 1-5.5-10.6z"
            fill="#FDE047"
            stroke="#3730A3"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Awan empuk di bawah bulan */}
          <path
            d="M6.4 20.4h11.6a2.6 2.6 0 0 0 .4-5.15 3.6 3.6 0 0 0-6.8-1.1 2.9 2.9 0 0 0-5.2 1.85 2.3 2.3 0 0 0 0 4.4z"
            fill="#E0E7FF"
            stroke="#3730A3"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      );

    // =========================================================================
    // IKON NAVIGASI & UI BERLAPIS DUOTONE (Ramah, Organik, Tidak Kaku)
    // =========================================================================

    case 'home':
      return (
        <>
          <path d="M4.8 11.2L12 5l7.2 6.2v8.1a1.5 1.5 0 0 1-1.5 1.5H6.3a1.5 1.5 0 0 1-1.5-1.5z" fill={color} fillOpacity="0.18" />
          <path d="M3.2 11.5L12 4l8.8 7.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5.2 10.6v8.6a1.6 1.6 0 0 0 1.6 1.6h10.4a1.6 1.6 0 0 0 1.6-1.6v-8.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9.6 20.8v-4.6a2.4 2.4 0 0 1 4.8 0v4.6" fill={color} fillOpacity="0.28" stroke={color} strokeWidth={strokeWidth * 0.9} strokeLinecap="round" />
          <circle cx="12" cy="9.4" r="1.15" fill={color} />
        </>
      );

    case 'report':
      return (
        <>
          <rect x="5" y="4.2" width="14" height="16.6" rx="2.6" fill={color} fillOpacity="0.16" stroke={color} strokeWidth={strokeWidth} />
          <rect x="8.6" y="2.6" width="6.8" height="3.2" rx="1.2" fill={color} fillOpacity="0.32" stroke={color} strokeWidth={strokeWidth * 0.85} />
          <path d="M8.4 10.6h7.2M8.4 14.1h4.6" stroke={color} strokeWidth={strokeWidth * 0.9} strokeLinecap="round" />
          <path d="M8.5 17.5l1.3 1.2 2.4-2.3" stroke={color} strokeWidth={strokeWidth * 0.9} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="15.5" cy="16.8" r="1.4" fill={color} fillOpacity="0.55" />
        </>
      );

    case 'message':
      return (
        <>
          <path
            d="M4.2 6.2a2.4 2.4 0 0 1 2.4-2.4h10.8a2.4 2.4 0 0 1 2.4 2.4v7.6a2.4 2.4 0 0 1-2.4 2.4H10l-4.4 3.4a.6.6 0 0 1-1-.47V16.2h-.4z"
            fill={color}
            fillOpacity="0.18"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <circle cx="8.8" cy="10" r="1.15" fill={color} />
          <circle cx="12" cy="10" r="1.15" fill={color} />
          <circle cx="15.2" cy="10" r="1.15" fill={color} />
        </>
      );

    case 'profile':
      return (
        <>
          <circle cx="12" cy="8.2" r="3.8" fill={color} fillOpacity="0.22" stroke={color} strokeWidth={strokeWidth} />
          <path
            d="M4.6 20.2c.6-3.9 3.4-6.2 7.4-6.2s6.8 2.3 7.4 6.2a.8.8 0 0 1-.8.9H5.4a.8.8 0 0 1-.8-.9z"
            fill={color}
            fillOpacity="0.16"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        </>
      );

    case 'settings':
      return (
        <>
          <path d="M4 7.5h5.5M14.5 7.5H20M4 16.5h9.5M18.5 16.5H20" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <circle cx="12" cy="7.5" r="2.7" fill={color} fillOpacity="0.24" stroke={color} strokeWidth={strokeWidth} />
          <circle cx="16" cy="16.5" r="2.7" fill={color} fillOpacity="0.24" stroke={color} strokeWidth={strokeWidth} />
          <circle cx="12" cy="7.5" r="0.9" fill={color} />
          <circle cx="16" cy="16.5" r="0.9" fill={color} />
        </>
      );

    case 'gradCap':
      return (
        <>
          <path
            d="M12 4.2L21.2 8.6 12 13 2.8 8.6z"
            fill={color}
            fillOpacity="0.24"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M6.5 10.6v4.6c0 1.8 2.5 3.4 5.5 3.4s5.5-1.6 5.5-3.4v-4.6"
            fill={color}
            fillOpacity="0.12"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M20 9.4v5.2" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="15.8" r="1.4" fill="#F59E0B" />
        </>
      );

    case 'speaker':
      return (
        <>
          <path
            d="M4.2 9.4a1.2 1.2 0 0 1 1.2-1.2h2.8l4.5-3.7a.8.8 0 0 1 1.3.62v13.76a.8.8 0 0 1-1.3.62l-4.5-3.7H5.4a1.2 1.2 0 0 1-1.2-1.2z"
            fill={color}
            fillOpacity="0.22"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path d="M16.8 9.2a4.1 4.1 0 0 1 0 5.6M19.3 6.6a7.8 7.8 0 0 1 0 10.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      );

    case 'speakerShort':
      return (
        <>
          <path
            d="M4.5 9.5a1.2 1.2 0 0 1 1.2-1.2h2.7l4.3-3.5a.8.8 0 0 1 1.3.62v13.16a.8.8 0 0 1-1.3.62l-4.3-3.5H5.7a1.2 1.2 0 0 1-1.2-1.2z"
            fill={color}
            fillOpacity="0.22"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path d="M17.2 9a4.4 4.4 0 0 1 0 6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      );

    case 'star':
      return (
        <>
          <path
            d="M12 3.2l2.6 5.2 5.8.85-4.2 4.1 1 5.75L12 16.4l-5.2 2.7 1-5.75-4.2-4.1 5.8-.85z"
            fill="#FBBF24"
            fillOpacity="0.45"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <circle cx="19.8" cy="4.2" r="1" fill="#F59E0B" />
        </>
      );

    case 'bookOpen':
      return (
        <>
          <path
            d="M3.2 6.2a2 2 0 0 1 2-2h4.4a2.4 2.4 0 0 1 2.4 2.4v12.8a2.2 2.2 0 0 0-2.2-1.8H5.2a2 2 0 0 1-2-2z"
            fill={color}
            fillOpacity="0.18"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M20.8 6.2a2 2 0 0 0-2-2h-4.4a2.4 2.4 0 0 0-2.4 2.4v12.8a2.2 2.2 0 0 1 2.2-1.8h4.6a2 2 0 0 0 2-2z"
            fill={color}
            fillOpacity="0.1"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        </>
      );

    case 'mic':
      return (
        <>
          <rect x="8.8" y="3.5" width="6.4" height="10.2" rx="3.2" fill={color} fillOpacity="0.22" stroke={color} strokeWidth={strokeWidth} />
          <path d="M5.5 11.2a6.5 6.5 0 0 0 13 0M12 17.7v3M8.8 20.7h6.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      );

    case 'camera':
      return (
        <>
          <path
            d="M4 8.5a2 2 0 0 1 2-2h2l1.4-2.2h5.2L16 6.5h2a2 2 0 0 1 2 2v9.3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"
            fill={color}
            fillOpacity="0.16"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <circle cx="12" cy="13.2" r="3.4" fill={color} fillOpacity="0.22" stroke={color} strokeWidth={strokeWidth} />
          <circle cx="17.2" cy="9.6" r="0.9" fill={color} />
        </>
      );

    case 'download':
      return (
        <>
          <path d="M4.5 16.2v2.4a1.6 1.6 0 0 0 1.6 1.6h11.8a1.6 1.6 0 0 0 1.6-1.6v-2.4" fill={color} fillOpacity="0.14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 4.2v10.6M7.6 10.8L12 15.2l4.4-4.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'upload':
      return (
        <>
          <path d="M4.5 16.2v2.4a1.6 1.6 0 0 0 1.6 1.6h11.8a1.6 1.6 0 0 0 1.6-1.6v-2.4" fill={color} fillOpacity="0.14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 15.2V4.6M7.6 8.8L12 4.4l4.4 4.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="8.2" fill={color} fillOpacity="0.16" stroke={color} strokeWidth={strokeWidth} />
          <path d="M12 7.6v4.6l3 2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="1" fill={color} />
        </>
      );

    case 'alert':
      return (
        <>
          <path
            d="M10.4 4.2L2.4 18a1.8 1.8 0 0 0 1.6 2.7h16a1.8 1.8 0 0 0 1.6-2.7L13.6 4.2a1.8 1.8 0 0 0-3.2 0z"
            fill={color}
            fillOpacity="0.18"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path d="M12 9.2v4.3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <circle cx="12" cy="16.8" r="1.1" fill={color} />
        </>
      );

    case 'check':
      return (
        <path
          d="M5 12.6l4.6 4.6L19.4 7.2"
          stroke={color}
          strokeWidth={Math.max(strokeWidth, 2.4)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'half':
      return (
        <>
          <circle cx="12" cy="12" r="7.5" fill={color} fillOpacity="0.16" stroke={color} strokeWidth={strokeWidth} />
          <path d="M12 4.5a7.5 7.5 0 0 0 0 15z" fill={color} />
        </>
      );

    case 'back':
      return (
        <path
          d="M15 5.5L8.5 12 15 18.5"
          stroke={color}
          strokeWidth={Math.max(strokeWidth, 2.3)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'chevronRight':
      return (
        <path
          d="M9 5.5L15.5 12 9 18.5"
          stroke={color}
          strokeWidth={Math.max(strokeWidth, 2.2)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'plus':
      return (
        <path
          d="M12 5v14M5 12h14"
          stroke={color}
          strokeWidth={Math.max(strokeWidth, 2.3)}
          strokeLinecap="round"
        />
      );

    case 'search':
      return (
        <>
          <circle cx="10.5" cy="10.5" r="6" fill={color} fillOpacity="0.14" stroke={color} strokeWidth={strokeWidth} />
          <path d="M15.2 15.2l4.5 4.5" stroke={color} strokeWidth={Math.max(strokeWidth, 2.2)} strokeLinecap="round" />
        </>
      );

    case 'stop':
      return (
        <rect
          x="6.2"
          y="6.2"
          width="11.6"
          height="11.6"
          rx="2.8"
          fill={color}
          fillOpacity="0.88"
          stroke={color}
          strokeWidth="1.4"
        />
      );

    case 'waveform':
      return (
        <path
          d="M4 10.5v3M8 7.5v9M12 4.5v15M16 7.5v9M20 10.5v3"
          stroke={color}
          strokeWidth={Math.max(strokeWidth, 2.2)}
          strokeLinecap="round"
        />
      );

    case 'trash':
      return (
        <>
          <path d="M6.4 7.5l1 11.8a1.8 1.8 0 0 0 1.8 1.7h5.6a1.8 1.8 0 0 0 1.8-1.7l1-11.8" fill={color} fillOpacity="0.16" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
          <path d="M4.2 7.5h15.6M9.2 7.5V5a1.2 1.2 0 0 1 1.2-1.2h3.2A1.2 1.2 0 0 1 14.8 5v2.5M10.2 11.2v5.4M13.8 11.2v5.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      );

    default:
      return (
        <circle cx="12" cy="12" r="7" fill={color} fillOpacity="0.2" stroke={color} strokeWidth={strokeWidth} />
      );
  }
}

export function AppIcon({ name, size = 24, color = 'currentColor', strokeWidth = 2 }) {
  return (
    <svg
      className="paud-svg-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flex: 'none', display: 'inline-block' }}
    >
      {renderIllustratedIcon(name, color, strokeWidth)}
    </svg>
  );
}

export function LevelBars({ level = 0, activeColor, offColor, height = 22, width = 6 }) {
  const off = offColor || (level > 0 ? 'rgba(255,255,255,0.82)' : '#D1D5DB');
  const heights = [0.42, 0.62, 0.82, 1];
  return (
    <div
      style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height, flex: 'none' }}
      aria-hidden="true"
    >
      {heights.map((ratio, idx) => {
        const filled = level >= idx + 1;
        return (
          <span
            key={idx}
            style={{
              width,
              height: Math.round(height * ratio),
              borderRadius: width,
              background: filled ? activeColor : off,
              boxShadow: filled ? '0 1px 3px rgba(0,0,0,0.16)' : 'none',
              transition: 'height 0.16s ease, background-color 0.16s ease',
            }}
          />
        );
      })}
      {level === 4 && (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{ marginLeft: 1, alignSelf: 'flex-start' }}>
          <path
            d="M12 2l2.4 6.2L21 10.5l-6.6 2.3L12 19l-2.4-6.2L3 10.5l6.6-2.3z"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}
