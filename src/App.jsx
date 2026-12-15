// Pinned subject: simple RT finance app for a neighborhood treasurer. Plan: warm paper ledger meets modern utility, with terracotta as the one owned accent, a fast entry flow, and monthly recaps that make cash movement obvious.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowDownLeft, ArrowUp, ArrowUpRight, BookOpen, CalendarDays, Check, ChevronDown, Download, FileText, Globe2, Grid2X2, Home, LogOut, Menu, Pencil, Plus, Printer, ReceiptText, Search, Settings2, Trash2, Users, WalletCards, X } from "lucide-react";
import * as XLSX from "xlsx";
import "./styles.css";

const formatTanggalIndonesia = (date = new Date()) =>
  new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);

const namaBulan = [
  "Januari", "Februari", "Maret", "April",
  "Mei", "Juni", "Juli", "Agustus",
  "September", "Oktober", "November", "Desember"
];

const getPeriodeSekarang = () => {
  const sekarang = new Date();
  return `${namaBulan[sekarang.getMonth()]} ${sekarang.getFullYear()}`;
};

const getTanggalTransaksi = () => {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
};

const getDaftarPeriode = () => {
  // Tampilkan hanya Januari–Desember pada tahun berjalan.
  const tahunSekarang = new Date().getFullYear();
  return namaBulan.map((bulan) => `${bulan} ${tahunSekarang}`);
};

const periodeDariTanggal = (tanggal = "") => {
  const match = String(tanggal).match(/\b(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})\b/);
  if (!match) return "";
  const bulanMap = { jan: "Januari", feb: "Februari", mar: "Maret", apr: "April", mei: "Mei", jun: "Juni", jul: "Juli", agu: "Agustus", sep: "September", okt: "Oktober", nov: "November", des: "Desember" };
  const singkatan = match[2].toLowerCase().slice(0, 3);
  const bulan = bulanMap[singkatan];
  return bulan ? `${bulan} ${match[3]}` : "";
};

const cocokPeriode = (item, periode) => {
  if (periode === "Semua periode") return true;
  if (item.period) return item.period === periode;

  // Untuk data lama yang belum menyimpan field periode, cocokkan bulan DAN tahun pada tanggal.
  const [bulanDipilih, tahunDipilih] = periode.split(" ");
  const indeksBulan = namaBulan.indexOf(bulanDipilih);
  const singkatanBulan = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"][indeksBulan];
  const tanggal = (item.date || "").toLocaleLowerCase("id-ID");
  return Boolean(singkatanBulan && tanggal.includes(singkatanBulan) && tanggal.includes(tahunDipilih));
};

const seedResidents = [
  { id: 1, block: "A", subBlock: "A1", name: "Budi Santoso", house: "A-01" },
  { id: 2, block: "A", subBlock: "A2", name: "Siti Aminah", house: "A-02" },
  { id: 3, block: "B", subBlock: "B1", name: "Andi Wijaya", house: "B-03" },
  { id: 4, block: "B", subBlock: "B2", name: "Rina Kartika", house: "B-04" },
  { id: 5, block: "C", subBlock: "C1", name: "Dedi Kurniawan", house: "C-07" },
];
const seedEntries = [
  { id: 1, date: "21 Okt 2026", resident: "Budi Santoso", block: "A", clean: 15000, kas: 10000, other: 0 },
  { id: 2, date: "20 Okt 2026", resident: "Siti Aminah", block: "A", clean: 15000, kas: 10000, other: 5000 },
  { id: 3, date: "18 Okt 2026", resident: "Andi Wijaya", block: "B", clean: 15000, kas: 10000, other: 0 },
  { id: 4, date: "16 Okt 2026", resident: "Rina Kartika", block: "B", clean: 15000, kas: 10000, other: 0 },
];
const DEFAULT_COMMUNITY_IDENTITY = {
  rtNumber: "26",
  rwNumber: "04",
  kelurahan: "",
  kecamatan: "",
  kabupatenKota: "",
};
const getCommunityIdentityLine = (identity = DEFAULT_COMMUNITY_IDENTITY) =>
  `RT ${String(identity.rtNumber || "26").trim()} / RW ${String(identity.rwNumber || "04").trim()}`;
const getCommunityLocationLine = (identity = DEFAULT_COMMUNITY_IDENTITY) =>
  [
    identity.kelurahan ? `Kel. ${String(identity.kelurahan).trim()}` : "",
    identity.kecamatan ? `Kec. ${String(identity.kecamatan).trim()}` : "",
    identity.kabupatenKota ? String(identity.kabupatenKota).trim() : "",
  ].filter(Boolean).join(" · ");

const STORAGE_KEY = "kas-warga-rt-data-v1";
const readStored = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch { return null; } };
const money = (n) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

// Mengubah nominal menjadi teks terbilang untuk kuitansi.
const terbilangRupiah = (value) => {
  const number = Math.floor(Math.abs(Number(value) || 0));
  if (number === 0) return "nol rupiah";
  const words = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
  const spell = (n) => {
    if (n < 12) return words[n];
    if (n < 20) return `${words[n - 10]} belas`;
    if (n < 100) return `${words[Math.floor(n / 10)]} puluh${n % 10 ? ` ${spell(n % 10)}` : ""}`;
    if (n < 200) return `seratus${n - 100 ? ` ${spell(n - 100)}` : ""}`;
    if (n < 1000) return `${words[Math.floor(n / 100)]} ratus${n % 100 ? ` ${spell(n % 100)}` : ""}`;
    if (n < 2000) return `seribu${n - 1000 ? ` ${spell(n - 1000)}` : ""}`;
    if (n < 1000000) return `${spell(Math.floor(n / 1000))} ribu${n % 1000 ? ` ${spell(n % 1000)}` : ""}`;
    if (n < 1000000000) return `${spell(Math.floor(n / 1000000))} juta${n % 1000000 ? ` ${spell(n % 1000000)}` : ""}`;
    if (n < 1000000000000) return `${spell(Math.floor(n / 1000000000))} miliar${n % 1000000000 ? ` ${spell(n % 1000000000)}` : ""}`;
    return `${spell(Math.floor(n / 1000000000000))} triliun${n % 1000000000000 ? ` ${spell(n % 1000000000000)}` : ""}`;
  };
  return `${spell(number).replace(/\s+/g, " ").trim()} rupiah`;
};

const getReceiptDateCode = (value) => {
  const text = String(value || "").trim();
  const iso = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${iso[1]}${String(iso[2]).padStart(2, "0")}${String(iso[3]).padStart(2, "0")}`;
  const local = text.match(/(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(\d{4})/i);
  if (local) {
    const months = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];
    const key = local[2].toLocaleLowerCase("id-ID").slice(0, 3);
    const index = months.findIndex((month) => month.slice(0, 3) === key);
    if (index >= 0) return `${local[3]}${String(index + 1).padStart(2, "0")}${String(local[1]).padStart(2, "0")}`;
  }
  const now = new Date();
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
};

const createReceiptNumber = (direction, id, date) => {
  const digits = String(id ?? "").replace(/\D/g, "");
  const suffix = (digits || "1").slice(-6).padStart(6, "0");
  return `KW-${direction === "masuk" ? "M" : "K"}-${getReceiptDateCode(date)}-${suffix}`;
};
// Format angka input dengan pemisah ribuan.
// Nilai yang disimpan tetap berupa angka tanpa titik.
const parseNominalInput = (value) => Number(String(value ?? "").replace(/\D/g, "")) || 0;
const formatNominalInput = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "");

  return digits
    ? new Intl.NumberFormat("id-ID").format(Number(digits))
    : "";
};
// Mengurutkan blok dan subblok secara alami:
// E.01, E.02, E.03_1, E.03_2, E.03_10, E.04
const compareNatural = (a, b) =>
  String(a || "").localeCompare(
    String(b || ""),
    "id-ID",
    { numeric: true, sensitivity: "base" }
  );

// Mengurutkan daftar pembayaran berdasarkan blok, subblok,
// kemudian nama warga. Data asli tidak diubah.
const sortPaymentEntries = (items = []) =>
  [...items].sort((a, b) => {
    const blokA = a.block || a.subBlock || "";
    const blokB = b.block || b.subBlock || "";

    return (
      compareNatural(blokA, blokB) ||
      compareNatural(a.subBlock || "", b.subBlock || "") ||
      compareNatural(a.resident || "", b.resident || "")
    );
  });
const exportExcel = (
  entries,
  period = "Semua periode",
  fileLabel = "",
  communityIdentityLine = "RT 26 / RW 04",
  communityLocationLine = ""
) => {
  // Urutkan data sebelum diekspor
  const sortedEntries = sortPaymentEntries(entries);

  // Hitung total masing-masing kategori
  const cleanTotal = sortedEntries.reduce(
    (sum, e) => sum + Number(e.clean || 0), 0
  );

  const kasTotal = sortedEntries.reduce(
    (sum, e) => sum + Number(e.kas || 0), 0
  );

  const otherTotal = sortedEntries.reduce(
    (sum, e) => sum + Number(e.other || 0), 0
  );

  const grandTotal = cleanTotal + kasTotal + otherTotal;

  // Rincian pembayaran
  const rows = sortedEntries.map((e, index) => ({
    No: index + 1,
    "Nama Warga": e.resident || "",
    Periode: e.period || period,
    "Tanggal Bayar": e.date || "",
    Blok: e.subBlock || e.block || "",
    "Iuran Kebersihan": Number(e.clean || 0),
    "Iuran Kas RT": Number(e.kas || 0),
    "Iuran Lainnya": Number(e.other || 0),
    Total:
      Number(e.clean || 0) +
      Number(e.kas || 0) +
      Number(e.other || 0),
    Status: e.status || "Lunas",
  }));

  const worksheet = XLSX.utils.aoa_to_sheet([
    ["KAS WARGA"],
    [communityIdentityLine],
    [communityLocationLine],
    [],
  ]);
  XLSX.utils.sheet_add_json(worksheet, rows, { origin: "A5" });

  // Tambahkan ringkasan total di bawah tabel pembayaran
  XLSX.utils.sheet_add_aoa(
    worksheet,
    [
      [],
      ["RINGKASAN TOTAL IURAN"],
      ["Total Iuran Kebersihan", cleanTotal],
      ["Total Iuran Kas RT", kasTotal],
      ["Total Iuran Lainnya", otherTotal],
      ["TOTAL PEMASUKAN", grandTotal],
    ],
    { origin: -1 }
  );

  // Lebarkan baris identitas ke seluruh lebar tabel Excel.
  worksheet["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 9 } },
  ];
  worksheet["!rows"] = [
    { hpt: 24 },
    { hpt: 19 },
    { hpt: 18 },
    { hpt: 8 },
  ];

  worksheet["!cols"] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 20 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 17 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
  ];

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    `Rekap ${period}`.slice(0, 31)
  );

  XLSX.writeFile(
  workbook,
  `rekap-kas-rt-${period
    .toLowerCase()
    .replace(/\s+/g, "-")}${
    fileLabel
      ? "-" + fileLabel.toLowerCase().replace(/\s+/g, "-")
      : ""
  }.xlsx`
);
};
// Semua dialog aplikasi dirender langsung di body agar position: fixed selalu
// mengacu pada viewport, bukan pada area halaman yang memiliki transform/animasi.
// Penguncian scroll memakai reference counter agar aman jika dua dialog hidup
// bersamaan atau React StrictMode menjalankan siklus effect lebih dari sekali.
let activeModalPortalCount = 0;
let modalScrollSnapshot = null;

function acquireModalViewportLock() {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return () => {};
  }

  if (activeModalPortalCount === 0) {
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

    modalScrollSnapshot = {
      scrollY,
      body: {
        position: body.style.position,
        top: body.style.top,
        left: body.style.left,
        right: body.style.right,
        width: body.style.width,
        overflow: body.style.overflow,
        overscrollBehavior: body.style.overscrollBehavior,
      },
      htmlOverflow: html.style.overflow,
    };

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = `${scrollbarWidth}px`;
    body.style.width = "auto";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    html.style.overflow = "hidden";
  }

  activeModalPortalCount += 1;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    activeModalPortalCount = Math.max(0, activeModalPortalCount - 1);

    if (activeModalPortalCount === 0 && modalScrollSnapshot) {
      const body = document.body;
      const html = document.documentElement;
      const snapshot = modalScrollSnapshot;

      body.style.position = snapshot.body.position;
      body.style.top = snapshot.body.top;
      body.style.left = snapshot.body.left;
      body.style.right = snapshot.body.right;
      body.style.width = snapshot.body.width;
      body.style.overflow = snapshot.body.overflow;
      body.style.overscrollBehavior = snapshot.body.overscrollBehavior;
      html.style.overflow = snapshot.htmlOverflow;
      modalScrollSnapshot = null;
      window.scrollTo(0, snapshot.scrollY);
    }
  };
}

function ModalPortal({ children }) {
  useEffect(() => acquireModalViewportLock(), []);
  return createPortal(children, document.body);
}

export default function App({ user, onSignOut }) {

  // Mengambil nama pengguna dari akun yang sedang login
  const namaPengguna =
    user?.user_metadata?.username?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    user?.user_metadata?.name?.trim() ||
    user?.email?.split("@")[0] ||
    "Pengelola";
  // Setiap menu menyimpan posisi scroll-nya sendiri.
  // Saat berpindah menu, halaman tujuan kembali ke posisi scroll miliknya,
  // bukan mewarisi posisi scroll dari menu sebelumnya.
  const [active, setActiveState] = useState("overview");
  const activeMenuRef = useRef("overview");
  const menuScrollPositionsRef = useRef({ overview: 0 });
  const getCurrentPageScroll = () =>
    window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
  const setActive = (nextActive) => {
    const currentActive = activeMenuRef.current;
    const resolvedNext = typeof nextActive === "function" ? nextActive(currentActive) : nextActive;
    if (resolvedNext !== currentActive) {
      menuScrollPositionsRef.current[currentActive] = getCurrentPageScroll();
      activeMenuRef.current = resolvedNext;
      setActiveState(resolvedNext);
    }
  };
  useLayoutEffect(() => {
    activeMenuRef.current = active;
    const targetScroll = menuScrollPositionsRef.current[active] ?? 0;
    // Pemulihan dilakukan langsung sebelum browser menggambar halaman baru.
    window.scrollTo(0, targetScroll);
  }, [active]);

  const signOutStarted = useRef(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [lastSync, setLastSync] = useState(() => localStorage.getItem("kas-warga-rt-last-sync") || "Belum disinkronkan");
  const stored = readStored();
  const [residents, setResidents] = useState(stored?.residents ?? []);
  const [entries, setEntries] = useState(stored?.entries ?? []);
  const defaultCashOut = [{ id: 1, date: "19 Okt 2026", title: "Pembelian alat kebersihan", amount: 850000 }, { id: 2, date: "12 Okt 2026", title: "Lampu jalan RT", amount: 400000 }];
  const [cashOut, setCashOut] = useState(stored?.cashOut ?? []);
  const [otherIncome, setOtherIncome] = useState(stored?.otherIncome ?? []);
  const [openingBalance, setOpeningBalance] = useState(stored?.openingBalance ?? 0);
  const [manualAdjustment, setManualAdjustment] = useState(stored?.manualAdjustment ?? 0);
  const [balanceHistory, setBalanceHistory] = useState(stored?.balanceHistory ?? []);
  const [communityIdentity, setCommunityIdentity] = useState(() => ({
    ...DEFAULT_COMMUNITY_IDENTITY,
    ...(stored?.communityIdentity || {}),
  }));
  const communityIdentityLine = getCommunityIdentityLine(communityIdentity);
  const communityLocationLine = getCommunityLocationLine(communityIdentity);
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseRecipient, setExpenseRecipient] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expensePeriod, setExpensePeriod] = useState(getPeriodeSekarang());
  const [editingExpense, setEditingExpense] = useState(null);
  const [otherIncomeTitle, setOtherIncomeTitle] = useState("");
  const [otherIncomeSourceName, setOtherIncomeSourceName] = useState("");
  const [otherIncomeAmount, setOtherIncomeAmount] = useState("");
  const [otherIncomePeriod, setOtherIncomePeriod] = useState(getPeriodeSekarang());
  const [editingOtherIncome, setEditingOtherIncome] = useState(null);
  const [block, setBlock] = useState("");
  const [paymentSubBlock, setPaymentSubBlock] = useState("");
  const [resident, setResident] = useState("");
  const selectedResident = residents.find((r) => r.name === resident);
  const autoSubBlock = selectedResident?.subBlock || "";
  const [clean, setClean] = useState("");
  const [kas, setKas] = useState("");
  const [other, setOther] = useState("");
  const [paymentPeriod, setPaymentPeriod] = useState(getPeriodeSekarang());
  const [residentName, setResidentName] = useState("");
  const [residentBlock, setResidentBlock] = useState("");
  const [residentSubBlock, setResidentSubBlock] = useState("");
  const [editingResident, setEditingResident] = useState(null);
  const [editingEntry, setEditingEntry] = useState(null);
  const [residentSearch, setResidentSearch] = useState("");
  const [recapSearch, setRecapSearch] = useState("");
  const [residentFilter, setResidentFilter] = useState("Semua blok");
  const [residentSubFilter, setResidentSubFilter] = useState("Semua sub blok");
  const [notice, setNotice] = useState("");
  const [receiptData, setReceiptData] = useState(() => {
    // Cadangan jika WebView tidak memulihkan halaman aplikasi dari bfcache
    // setelah dokumen cetak A6 ditutup.
    try {
      const pending = sessionStorage.getItem("kaswarga-pending-receipt-after-print");
      if (!pending) return null;
      sessionStorage.removeItem("kaswarga-pending-receipt-after-print");
      const parsed = JSON.parse(pending);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (error) {
      return null;
    }
  });
  const openReceipt = (kind, record) => {
    if (!record) return;
    const isPayment = kind === "payment";
    const isOtherIncome = kind === "otherIncome";
    const direction = kind === "expense" ? "keluar" : "masuk";
    const amount = isPayment
      ? Number(record.clean || 0) + Number(record.kas || 0) + Number(record.other || 0)
      : Number(record.amount || 0);
    const details = isPayment
      ? [
          { label: "Iuran kebersihan", amount: Number(record.clean || 0) },
          { label: "Iuran kas RT", amount: Number(record.kas || 0) },
          { label: "Iuran lainnya", amount: Number(record.other || 0) },
        ].filter((item) => item.amount > 0)
      : [{ label: isOtherIncome ? "Pemasukan lain" : "Pengeluaran", amount }];
    const date = record.date || getTanggalTransaksi();
    const blockReference = isPayment
      ? [record.block ? `Blok ${record.block}` : "", record.subBlock ? `Sub blok ${record.subBlock}` : ""].filter(Boolean).join(" · ")
      : "";
    const partyName = isPayment
      ? (record.resident || "Nama warga belum diisi")
      : isOtherIncome
        ? (record.from || record.sourceName || record.payer || "Belum dicantumkan")
        : (record.recipient || record.paidTo || record.receiver || "Belum dicantumkan");
    const purpose = isPayment ? "Pembayaran iuran warga" : (record.title || (isOtherIncome ? "Pemasukan lain" : "Pengeluaran kas"));
    setReceiptData({
      id: record.id,
      direction,
      date,
      period: record.period || periodeDariTanggal(date) || "-",
      amount,
      details,
      partyName,
      partyLabel: direction === "masuk" ? "Telah diterima dari" : "Telah dibayarkan kepada",
      purpose,
      reference: blockReference,
      receiptNumber: createReceiptNumber(direction, record.id, date),
      isPayment,
    });
  };
  // Modal konfirmasi khusus aplikasi
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmClosing, setConfirmClosing] = useState(false);
  const closeConfirmDialog = (runAction = false) => {
    if (!confirmDialog || confirmClosing) return;
    const action = runAction ? confirmDialog.action : null;
    setConfirmClosing(true);
    window.setTimeout(() => {
      setConfirmDialog(null);
      setConfirmClosing(false);
      if (action) action();
    }, 190);
  };
  const requestConfirmation = (message, action) => {
    setConfirmClosing(false);
    setConfirmDialog({ message, action });
  };
  const handleConfirmAction = () => closeConfirmDialog(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const fileInput = { current: null };

  // Menutup dialog paling atas sebelum navigasi berpindah halaman.
  // Dialog detail transaksi memakai aria-modal dan tombol penutup masing-masing.
  const closeTopmostDialogForBack = () => {
    const dialogs = Array.from(document.querySelectorAll('[aria-modal="true"]'))
      .filter((element) => element.getClientRects().length > 0);
    const topDialog = dialogs[dialogs.length - 1];
    if (!topDialog) return false;

    const closeButton = topDialog.querySelector(
      'button[aria-label*="tutup" i], button[aria-label*="close" i], ' +
      'button[title*="tutup" i], .payment-preview-close, .payment-detail-close, ' +
      '.cashflow-detail-close, button.cancel-btn'
    );

    if (closeButton && !closeButton.disabled) {
      closeButton.click();
      return true;
    }

    const dismissButton = Array.from(topDialog.querySelectorAll('button')).find((button) =>
      /^(tutup|mengerti|batal|kembali|close)$/i.test((button.textContent || '').trim())
    );
    if (dismissButton) dismissButton.click();

    // Jangan meneruskan Back ke halaman di belakang dialog, meskipun dialog
    // tertentu tidak menyediakan tombol tutup yang dikenali.
    return true;
  };

  // Satu aturan Back untuk tombol Android dan gestur Back dari tepi layar.
  const handleAppBack = () => {
    // Konfirmasi yang sedang terbuka harus ditutup/dibatalkan lebih dahulu.
    if (confirmDialog) {
      if (!confirmClosing) closeConfirmDialog(false);
      return;
    }

    // Popup kuitansi adalah lapisan teratas. Back Android/gestur harus
    // menutup popup ini dahulu, bukan berpindah menu atau keluar aplikasi.
    if (receiptData) {
      setReceiptData(null);
      return;
    }

    // Tutup panel navigasi mobile sebelum meninggalkan halaman.
    if (mobileMoreOpen) {
      setMobileMoreOpen(false);
      return;
    }
    if (mobileMenuOpen) {
      setMobileMenuOpen(false);
      return;
    }

    // Contoh: Beranda > Rekap > Detail transaksi > Back = kembali ke Rekap.
    if (closeTopmostDialogForBack()) return;

    // Semua menu utama kembali langsung ke Beranda; tidak menumpuk riwayat menu.
    if (settingsOpen || active !== 'overview') {
      setSettingsOpen(false);
      setMobileMoreOpen(false);
      setMobileMenuOpen(false);
      setActive('overview');
      return;
    }

    // Back di Beranda meminta konfirmasi. Aplikasi hanya ditutup setelah
    // pengguna memilih tombol konfirmasi pada dialog yang sudah ada.
    requestConfirmation('Apakah Anda yakin ingin keluar dari aplikasi?', () => {
      const androidBridge = window.KasWargaAndroid;
      if (androidBridge && typeof androidBridge.exitApp === 'function') {
        androidBridge.exitApp();
      } else {
        setNotice('Perintah keluar aplikasi hanya tersedia pada aplikasi Android.');
        window.setTimeout(() => setNotice(''), 2600);
      }
    });
  };

  useEffect(() => {
    const clearPendingReceiptRestore = () => {
      try { sessionStorage.removeItem("kaswarga-pending-receipt-after-print"); } catch (error) {}
      const previousPrintUrl = window.__kasWargaReceiptPrintBlobUrl;
      if (previousPrintUrl) {
        try { URL.revokeObjectURL(previousPrintUrl); } catch (error) {}
        delete window.__kasWargaReceiptPrintBlobUrl;
      }
    };
    window.addEventListener("pageshow", clearPendingReceiptRestore);
    return () => window.removeEventListener("pageshow", clearPendingReceiptRestore);
  }, []);

  useEffect(() => {
    const onAndroidBack = () => handleAppBack();
    window.addEventListener('kaswarga:android-back', onAndroidBack);
    return () => window.removeEventListener('kaswarga:android-back', onAndroidBack);
  }, [
    active,
    confirmDialog,
    confirmClosing,
    mobileMoreOpen,
    mobileMenuOpen,
    settingsOpen,
    receiptData,
  ]);

  useEffect(() => {
    const online = () => { setIsOnline(true); const now = new Date().toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }); localStorage.setItem("kas-warga-rt-last-sync", now); setLastSync(now); setNotice("Sinkronisasi otomatis selesai"); setTimeout(() => setNotice(""), 2200); }; const offline = () => setIsOnline(false);
    window.addEventListener("online", online); window.addEventListener("offline", offline);
    return () => { window.removeEventListener("online", online); window.removeEventListener("offline", offline); };
  }, []);
  // Keluar otomatis hanya setelah 15 menit tanpa aktivitas.
  // Jangan menjalankan logout pada pagehide/beforeunload karena event tersebut
  // juga terpanggil saat refresh, pindah halaman, atau WebView memuat ulang app.
  // Sesi login Supabase harus tetap tersimpan agar pengguna tidak terjebak
  // kembali ke halaman login setiap aplikasi dibuka ulang.
  useEffect(() => {
    if (typeof onSignOut !== "function") return undefined;

    let idleTimer;
    let isEffectActive = true;
    const IDLE_TIMEOUT_MS = 15 * 60 * 1000;

    // Reset penanda ketika effect aktif kembali (misalnya StrictMode).
    signOutStarted.current = false;

    const jalankanLogout = async () => {
      if (!isEffectActive || signOutStarted.current) return;

      signOutStarted.current = true;
      window.clearTimeout(idleTimer);

      try {
        await onSignOut();
      } catch (error) {
        console.error("Gagal menjalankan logout otomatis:", error);
        // Izinkan percobaan berikutnya jika proses logout gagal.
        signOutStarted.current = false;
        aturUlangTimer();
      }
    };

    const aturUlangTimer = () => {
      window.clearTimeout(idleTimer);
      if (isEffectActive && !signOutStarted.current) {
        idleTimer = window.setTimeout(jalankanLogout, IDLE_TIMEOUT_MS);
      }
    };

    const aktivitas = ["pointerdown", "keydown", "mousemove", "touchstart", "scroll"];
    aktivitas.forEach((eventName) =>
      window.addEventListener(eventName, aturUlangTimer, { passive: true })
    );

    aturUlangTimer();

    return () => {
      isEffectActive = false;
      window.clearTimeout(idleTimer);
      aktivitas.forEach((eventName) =>
        window.removeEventListener(eventName, aturUlangTimer)
      );
    };
  }, [onSignOut]);

  useEffect(() => {
    setEntries((current) => current.map((item) => item.resident ? item : { ...item, resident: residents.find((r) => r.block === item.block && r.subBlock === item.subBlock)?.name || "Nama belum diisi" }));
  }, []);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ residents, entries, cashOut, otherIncome, openingBalance, manualAdjustment, balanceHistory, communityIdentity }));
  }, [residents, entries, cashOut, otherIncome, openingBalance, manualAdjustment, balanceHistory, communityIdentity]);

  const total = useMemo(
    () => entries.reduce((sum, e) => sum + Number(e.clean || 0) + Number(e.kas || 0) + Number(e.other || 0), 0),
    [entries]
  );
  const runningBalance = useMemo(
    () => Number(openingBalance || 0) + total + otherIncome.reduce((sum, item) => sum + Number(item.amount || 0), 0) - cashOut.reduce((sum, e) => sum + Number(e.amount || 0), 0) + Number(manualAdjustment || 0),
    [openingBalance, total, otherIncome, cashOut, manualAdjustment]
  );
  const backupData = () => {
    const payload = { app: `Kas Warga ${communityIdentityLine}`, version: 2, exportedAt: new Date().toISOString(), residents, entries, cashOut, otherIncome, openingBalance, manualAdjustment, balanceHistory, communityIdentity };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a");
    link.href = url; link.download = `backup-kas-rt-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url);
    setNotice("Backup data berhasil diunduh"); setTimeout(() => setNotice(""), 2200);
  };
  const resetData = () => {
    requestConfirmation(
      "Kosongkan semua data kas, warga, transaksi, dan riwayat? Data dummy akan dihapus.",
      () => {
        setResidents([]); setEntries([]); setCashOut([]); setOtherIncome([]);
        setOpeningBalance(0); setManualAdjustment(0); setBalanceHistory([]);
        setNotice("Semua data berhasil dikosongkan");
        setTimeout(() => setNotice(""), 2600);
      }
    );
  };
  const restoreData = (event) => {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { try { const data = JSON.parse(reader.result); if (!Array.isArray(data.residents) || !Array.isArray(data.entries)) throw new Error(); setResidents(data.residents); setEntries(data.entries); setCashOut(Array.isArray(data.cashOut) ? data.cashOut : []); setOtherIncome(Array.isArray(data.otherIncome) ? data.otherIncome : []); if (Number.isFinite(Number(data.openingBalance))) setOpeningBalance(Number(data.openingBalance)); if (Number.isFinite(Number(data.manualAdjustment))) setManualAdjustment(Number(data.manualAdjustment)); if (Array.isArray(data.balanceHistory)) setBalanceHistory(data.balanceHistory); if (data.communityIdentity && typeof data.communityIdentity === "object") setCommunityIdentity({ ...DEFAULT_COMMUNITY_IDENTITY, ...data.communityIdentity }); setNotice("Data berhasil dipulihkan"); } catch { setNotice("File backup tidak valid"); } setTimeout(() => setNotice(""), 2600); event.target.value = ""; };
    reader.readAsText(file);
  };
  const addExpense = (event) => {
    event.preventDefault();
    if (!expenseTitle.trim() || parseNominalInput(expenseAmount) <= 0) return;
    
const record = {
  id: editingExpense ? editingExpense.id : Date.now(),
  date: editingExpense
    ? editingExpense.date
    : getTanggalTransaksi(),
  title: expenseTitle.trim(),
  recipient: expenseRecipient.trim(),
  period: expensePeriod || getPeriodeSekarang(),
  amount: parseNominalInput(expenseAmount)
};

    setCashOut(editingExpense ? cashOut.map((item) => item.id === editingExpense.id ? record : item) : [record, ...cashOut]);
    setEditingExpense(null);
    setExpenseTitle("");
    setExpenseRecipient("");
    setExpenseAmount("");
    setExpensePeriod(getPeriodeSekarang());
    setNotice(editingExpense ? "Pengeluaran diperbarui" : "Pengeluaran berhasil dicatat");
    setTimeout(() => setNotice(""), 2200);
  };
  const addOtherIncomeEntry = (event) => {
    event.preventDefault();
    const amount = parseNominalInput(otherIncomeAmount);
    if (!otherIncomeTitle.trim() || amount <= 0) return;

    const record = {
      id: editingOtherIncome ? editingOtherIncome.id : Date.now(),
      date: editingOtherIncome ? editingOtherIncome.date : getTanggalTransaksi(),
      title: otherIncomeTitle.trim(),
      sourceName: otherIncomeSourceName.trim(),
      period: otherIncomePeriod || getPeriodeSekarang(),
      amount,
    };

    setOtherIncome(editingOtherIncome
      ? otherIncome.map((item) => item.id === editingOtherIncome.id ? record : item)
      : [record, ...otherIncome]
    );
    setEditingOtherIncome(null);
    setOtherIncomeTitle("");
    setOtherIncomeSourceName("");
    setOtherIncomeAmount("");
    setOtherIncomePeriod(getPeriodeSekarang());
    setNotice(editingOtherIncome ? "Pemasukan lain diperbarui" : "Pemasukan lain berhasil dicatat");
    setTimeout(() => setNotice(""), 2200);
  };
  const addEntry = (e) => {
  e?.preventDefault?.();

  const record = {
    id: editingEntry ? editingEntry.id : Date.now(),

    // Tanggal transaksi mengikuti tanggal saat ini.
    // Jika mengedit transaksi lama, tanggalnya dipertahankan.
    date: editingEntry
      ? editingEntry.date
      : getTanggalTransaksi(),

    // Periode iuran dipilih terpisah dari tanggal transaksi.
    period: paymentPeriod || getPeriodeSekarang(),

    resident,
    block: block.trim().toUpperCase(),
    subBlock: paymentSubBlock || autoSubBlock,
    clean: Number(clean),
    kas: Number(kas),
    other: Number(other),
  };

  setEntries(
    editingEntry
      ? entries.map((item) =>
          item.id === editingEntry.id ? record : item
        )
      : [record, ...entries]
  );

  setEditingEntry(null);

  // Setelah penyimpanan, form kembali ke periode bulan ini.
  setPaymentPeriod(getPeriodeSekarang());
  setBlock("");
  setResident("");
  setClean("");
  setKas("");
  setOther("");
  setPaymentSubBlock("");

  setNotice(
    editingEntry
      ? "Pembayaran diperbarui"
      : "Pembayaran berhasil dicatat"
  );

  setTimeout(() => setNotice(""), 2200);
};
  
  const addResident = (e) => {
    e.preventDefault();
    const name = residentName.trim();
    const blockName = residentBlock.trim();
    const subBlockName = residentSubBlock.trim();
    if (!name || !blockName || !subBlockName) {
      setNotice("Nama, blok, dan sub blok wajib diisi");
      setTimeout(() => setNotice(""), 2600);
      return;
    }
    const duplicate = residents.some((r) => r.name.trim().toLowerCase() === name.toLowerCase() && r.id !== editingResident);
    if (duplicate) {
      setNotice("Nama warga sudah terdaftar");
      setTimeout(() => setNotice(""), 2600);
      return;
    }
    if (editingResident) {
      setResidents(residents.map((r) => r.id === editingResident ? { ...r, name, block: blockName, subBlock: subBlockName } : r));
      setEditingResident(null);
      setNotice("Data warga diperbarui");
    } else {
      setResidents([...residents, { id: Date.now(), block: blockName, subBlock: subBlockName, name, house: `${subBlockName}-${String(residents.length + 1).padStart(2, "0")}` }]);
      setNotice("Nama warga ditambahkan");
    }
    setResidentName("");
    setTimeout(() => setNotice(""), 2200);
  };
  const startEditExpense = (expense) => {
    setEditingExpense(expense);
    setExpenseTitle(expense.title);
    setExpenseRecipient(expense.recipient || expense.paidTo || expense.receiver || "");
    setExpenseAmount(String(expense.amount));
    setExpensePeriod(expense.period || periodeDariTanggal(expense.date) || getPeriodeSekarang());
    setActive("cashflow");
  };
  const cancelExpenseEdit = () => {
    setEditingExpense(null);
    setExpenseTitle("");
    setExpenseRecipient("");
    setExpenseAmount("");
    setExpensePeriod(getPeriodeSekarang());
  };
  const startEditOtherIncome = (item) => {
    setEditingOtherIncome(item);
    setOtherIncomeTitle(item.title);
    setOtherIncomeSourceName(item.sourceName || item.from || item.payer || "");
    setOtherIncomeAmount(String(item.amount));
    setOtherIncomePeriod(item.period || periodeDariTanggal(item.date) || getPeriodeSekarang());
    setActive("cashflow");
  };
  const cancelOtherIncomeEdit = () => {
    setEditingOtherIncome(null);
    setOtherIncomeTitle("");
    setOtherIncomeSourceName("");
    setOtherIncomeAmount("");
    setOtherIncomePeriod(getPeriodeSekarang());
  };
  const deleteOtherIncome = (id) => {
    const target = otherIncome.find((item) => item.id === id);
    if (!target) return;
    const originMenu = active;

    requestConfirmation(
      `Apakah Anda yakin ingin menghapus pemasukan lain "${target.title}"?`,
      () => {
        setOtherIncome(otherIncome.filter((item) => item.id !== id));
        setActive(originMenu);
        setSettingsOpen(false);
        setNotice("Pemasukan lain dihapus");
        setTimeout(() => setNotice(""), 2200);
      }
    );
  };
  const deleteExpense = (id) => {
  const target = cashOut.find((item) => item.id === id);
  if (!target) return;
  const originMenu = active;

  requestConfirmation(
    `Apakah Anda yakin ingin menghapus pencatatan keluar "${target.title}"?`,
    () => {
      setCashOut(cashOut.filter((item) => item.id !== id));
      setActive(originMenu);
      setSettingsOpen(false);
      setNotice("Pengeluaran dihapus");
      setTimeout(() => setNotice(""), 2200);
    }
  );
};
  const startEditEntry = (entry) => {
    setEditingEntry(entry);
    setResident(entry.resident);
    setBlock(entry.block);
    setPaymentSubBlock(entry.subBlock || "");
    setClean(String(entry.clean));
    setKas(String(entry.kas));
    setOther(String(entry.other || 0));
    setActive("input");
  };
  const deleteEntry = (id) => {
  const target = entries.find((item) => item.id === id);
  if (!target) return;
  const originMenu = active;

  requestConfirmation(
    `Apakah Anda yakin ingin menghapus pembayaran ${target.resident}?`,
    () => {
      setEntries(entries.filter((item) => item.id !== id));
      setActive(originMenu);
      setSettingsOpen(false);
      setNotice("Pembayaran dihapus");
      setTimeout(() => setNotice(""), 2200);
    }
  );
};
  const startEditResident = (r) => {
    setEditingResident(r.id);
    setResidentName(r.name);
    setResidentBlock(r.block);
    setResidentSubBlock(r.subBlock || `${r.block}1`);
  };
  const deleteResident = (id) => {
  const target = residents.find((r) => r.id === id);
  if (!target) return;
  const originMenu = active;

  requestConfirmation(
    `Apakah Anda yakin ingin menghapus data warga ${target.name}?`,
    () => {
      setResidents(residents.filter((r) => r.id !== id));
      setActive(originMenu);
      setSettingsOpen(false);
      setNotice("Data warga dihapus");
      setTimeout(() => setNotice(""), 2200);
    }
  );
};
  return (
    <div className="app-shell">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        :root, body, .app-shell, .app-shell *, .login-screen, .login-screen * {
          font-family: 'Inter', sans-serif !important;
        }
        :root, body, .app-shell { font-size: 14px; }

        /* Tema Emerald Modern: hijau elegan, latar segar, dan kartu bersih */
        :root {
          --emerald-forest: #123B31;
          --emerald: #0F766E;
          --emerald-hover: #115E59;
          --mint: #34D399;
          --page-bg: #F3F8F5;
          --surface: #FFFFFF;
          --border-soft: #DCE9E2;
          --text-main: #20352E;
          --text-muted: #6B7F76;
        }
        body, .app-shell, .main {
          background: var(--page-bg) !important;
          color: var(--text-main);
        }
        .sidebar {
          background: var(--emerald-forest) !important;
          color: #F2FBF6 !important;
          border-color: #245347 !important;
        }
        .brand strong, .brand small, .side-label, .sidebar .nav-item,
        .sidebar .profile, .sidebar .profile small {
          color: #E5F4EC !important;
        }
        .brand-mark {
          color: var(--mint) !important;
        }
        .sidebar .nav-item {
          border-color: transparent !important;
        }
        .sidebar .nav-item:hover, .sidebar .nav-item.active {
          background: rgba(52, 211, 153, .15) !important;
          color: #FFFFFF !important;
        }
        .sidebar .nav-item.active {
          box-shadow: inset 3px 0 0 var(--mint);
        }
        .avatar, .resident-avatar {
          background: #D1FAE5 !important;
          color: var(--emerald-forest) !important;
        }
        .main, .content {
          color: var(--text-main);
        }
        .topbar, .section-head, .form-intro, .report-toolbar {
          color: var(--text-main);
        }
        .eyebrow, .muted, .subcopy, .field-hint, .stat-card small,
        .history-empty, .login-note {
          color: var(--text-muted);
        }
        .hero-card, .recap-banner, .recap-banner.cashflow-banner,
        .cashflow-banner, .report-heading {
          background: linear-gradient(125deg, #123B31 0%, #0F766E 100%) !important;
          color: #FFFFFF !important;
          border-color: #0F766E !important;
        }
        .hero-card .eyebrow, .hero-card .hero-note,
        .recap-banner .eyebrow, .recap-banner h2, .recap-banner p,
        .cashflow-banner .eyebrow, .cashflow-banner h2, .cashflow-banner p {
          color: #F0FDF4 !important;
        }
        .report-heading {
          padding: 28px 32px !important;
          border-radius: 12px !important;
          min-height: 150px;
          display: flex;
          align-items: center;
        }
        .report-heading .report-kicker,
        .report-heading h1,
        .report-heading p {
          color: #FFFFFF !important;
        }
        .report-heading h1 {
          margin: 8px 0 !important;
          line-height: 1.2 !important;
        }
        .report-period-control {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          margin: 0 0 20px;
          color: var(--text-muted);
          font-size: 13px;
          font-weight: 600;
        }
        .report-period-control select {
          min-width: 190px;
          padding: 10px 12px;
          border: 1px solid var(--border-soft);
          border-radius: 10px;
          background: #FFFFFF;
          color: var(--text-main);
          font: inherit;
        }
        .report-period-control select:focus {
          outline: 2px solid rgba(15, 118, 110, .2);
          border-color: var(--emerald);
        }
        .hero-art .sun, .login-sun {
          background: var(--mint) !important;
        }
        .hero-art .hill, .login-orbit {
          border-color: rgba(167, 243, 208, .5) !important;
        }
        .stat-card, .big-card, .table-card, .form-card, .history-card,
        .backup-card, .balance-settings, .public-breakdown, .public-kpi,
        .resident-card, .report-paper, .expense-form, .login-card {
          background: var(--surface) !important;
          border-color: var(--border-soft) !important;
          box-shadow: 0 8px 24px rgba(18, 59, 49, .055) !important;
        }
        .stat-icon.green, .stat-icon.gold {
          background: #D1FAE5 !important;
          color: var(--emerald) !important;
        }
        .stat-icon.red {
          background: #FCE7E7 !important;
          color: #B45353 !important;
        }
        .primary-btn, .login-btn {
          background: var(--emerald) !important;
          color: #FFFFFF !important;
          border-color: var(--emerald) !important;
        }
        .primary-btn:hover, .login-btn:hover {
          background: var(--emerald-hover) !important;
          border-color: var(--emerald-hover) !important;
        }
        .text-btn, .print-btn, .restore-btn {
          color: var(--emerald) !important;
        }
        .outline-light {
          color: #FFFFFF !important;
          border-color: rgba(255,255,255,.65) !important;
          background: rgba(255,255,255,.08) !important;
        }
        .outline-light:hover {
          background: rgba(255,255,255,.18) !important;
        }
        input, select, textarea, .input-money {
          border-color: #C9DCD2 !important;
          background-color: #FFFFFF !important;
          color: var(--text-main) !important;
        }
        input:focus, select:focus, textarea:focus {
          border-color: var(--emerald) !important;
          outline-color: rgba(15, 118, 110, .18) !important;
          box-shadow: 0 0 0 3px rgba(15, 118, 110, .10) !important;
        }
        .input-money > span {
          color: var(--emerald) !important;
          background: #F0FDF4 !important;
        }
        .table-card table thead, .table-card thead tr {
          background: #EAF4EE !important;
        }
        .table-card th {
          color: #31594B !important;
        }
        .table-card tbody tr:hover {
          background: #F5FBF7 !important;
        }
        .block-tag, .status-paid, .flow-in {
          background: #D1FAE5 !important;
          color: #065F46 !important;
          border-color: #A7F3D0 !important;
        }
        .flow-out, .icon-btn.delete {
          background: #FCE7E7 !important;
          color: #B45353 !important;
        }
        .icon-btn.edit {
          background: #E6F4ED !important;
          color: var(--emerald) !important;
        }
        .bar, .bar i {
          background: #D1FAE5 !important;
        }
        .bar i {
          background: var(--emerald) !important;
        }
        .notebook-icon, .tip > span, .history-dot {
          background: #D1FAE5 !important;
          color: var(--emerald) !important;
        }
        .privacy-note {
          background: #ECFDF5 !important;
          border-color: #A7F3D0 !important;
          color: #065F46 !important;
        }
        .connection-status span, .nav-dot {
          background: var(--mint) !important;
        }
        .mobile-menu-backdrop {
          background: rgba(8, 32, 25, .48) !important;
        }
        .toast {
          background: #123B31 !important;
          color: #FFFFFF !important;
        }
        .login-screen {
          background: var(--page-bg) !important;
        }
        .login-art {
          background: linear-gradient(145deg, #123B31 0%, #0F766E 100%) !important;
        }
        .login-copy {
          color: var(--text-muted);
        }
        @media (max-width: 760px) {
          .sidebar { background: var(--emerald-forest) !important; }
        }

        
/* Cetak/PDF: A4 Portrait, ringkas, elegan */
@page {
  size: A4 portrait;
  /* Margin luar dikelola sebagai padding internal di .app-shell agar tetap putih. */
  margin: 0;
}

@media print {
  :root {
    color-scheme: light !important;
  }

  html,
  body,
  #root,
  .app-shell {
    width: auto !important;
    min-width: 0 !important;
    max-width: none !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
    background: #FFFFFF !important;
  }

  body {
    color: #20352E !important;
    font-family: Arial, Helvetica, sans-serif !important;
    font-size: 9pt !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
    box-shadow: none !important;
    text-shadow: none !important;
  }

  /* Sembunyikan elemen navigasi dan kontrol */
  .sidebar,
  .topbar,
  .connection-status,
  .mobile-menu-backdrop,
  .recap-actions,
  .public-controls,
  .recap-page .primary-btn,
  .search,
  .toast,
  .login-screen,
  .add-resident,
  .resident-actions,
  .resident-toolbar select,
  .resident-toolbar .print-btn,
  .report-period-control,
  button,
  input,
  select,
  textarea {
    display: none !important;
  }

  /* Area utama memenuhi halaman cetak */
  .main,
  .content,
  .content.narrow,
  .recap-page,
  .public-summary,
  .report-page,
  .cashflow-page,
  .overview-page {
    display: block !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;
    min-height: 0 !important;
    height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
    background: #FFFFFF !important;
    border: 0 !important;
    border-radius: 0 !important;
  }

  /* Judul laporan */
  .report-toolbar {
    margin: 0 0 8px !important;
    padding: 0 0 6px !important;
    border-bottom: 1.5px solid #0F766E !important;
  }

  .report-toolbar h2,
  .public-heading h2 {
    margin: 0 0 3px !important;
    color: #123B31 !important;
    font-size: 17pt !important;
    line-height: 1.2 !important;
  }

  /* Header dan ringkasan */
  .recap-banner,
  .hero-card,
  .report-heading,
  .public-heading {
    min-height: 0 !important;
    height: auto !important;
    margin: 0 0 8px !important;
    padding: 10px 12px !important;
    color: #123B31 !important;
    background: #F0F7F3 !important;
    border: 1px solid #D7E7DE !important;
    border-radius: 7px !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  .recap-banner h2,
  .hero-card h2,
  .report-heading h1 {
    margin: 2px 0 4px !important;
    color: #123B31 !important;
    font-size: 17pt !important;
    line-height: 1.2 !important;
  }

  .recap-banner p,
  .hero-card p,
  .report-heading p,
  .report-toolbar .subcopy,
  .public-heading p {
    margin: 2px 0 0 !important;
    color: #52665D !important;
    font-size: 8.5pt !important;
  }

  .report-heading h1,
  .report-heading p {
    color: #123B31 !important;
  }

  .eyebrow,
  .report-kicker {
    color: #0F766E !important;
    font-size: 7pt !important;
    font-weight: 700 !important;
    letter-spacing: .08em !important;
  }

  /* Kartu ringkasan dibuat lebih hemat ruang */
  .recap-grid,
  .public-kpis,
  .report-stats {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 7px !important;
    margin: 7px 0 10px !important;
  }

  .big-card,
  .public-kpi,
  .public-breakdown,
  .privacy-note,
  .report-paper,
  .table-card,
  .stat-card,
  .form-card,
  .history-card,
  .resident-card,
  .expense-form,
  .balance-settings {
    min-width: 0 !important;
    min-height: 0 !important;
    height: auto !important;
    margin: 0 0 7px !important;
    padding: 8px 9px !important;
    color: #20352E !important;
    background: #FFFFFF !important;
    border: 1px solid #DCE7E1 !important;
    border-radius: 6px !important;
    break-inside: auto !important;
    page-break-inside: auto !important;
  }

  .big-card strong,
  .public-kpi strong,
  .report-stats b {
    display: block !important;
    margin: 2px 0 !important;
    color: #123B31 !important;
    font-size: 13pt !important;
    line-height: 1.2 !important;
  }

  .big-card small,
  .public-kpi small,
  .public-kpi span {
    color: #52665D !important;
    font-size: 7.5pt !important;
  }

  .bar {
    height: 4px !important;
    margin: 4px 0 !important;
  }

  /* Judul setiap bagian */
  .section-head {
    display: flex !important;
    justify-content: space-between !important;
    align-items: end !important;
    gap: 6px !important;
    margin: 9px 0 5px !important;
    padding: 0 0 4px !important;
    border-bottom: 1px solid #DCE7E1 !important;
  }

  .section-head h2,
  .report-paper h3,
  .public-breakdown h2 {
    margin: 1px 0 3px !important;
    color: #123B31 !important;
    font-size: 10.5pt !important;
    line-height: 1.25 !important;
  }

  /* Tabel laporan */
  .table-card,
  .table-card table,
  .recap-page table,
  .report-paper table,
  .public-summary table,
  table {
    display: table !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    margin: 0 !important;
    overflow: visible !important;
    border-collapse: collapse !important;
    table-layout: fixed !important;
  }

  table {
    font-size: 7pt !important;
    color: #263B33 !important;
  }

  thead {
    display: table-header-group !important;
  }

  tbody {
    display: table-row-group !important;
  }

  tr {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  th,
  td,
  .table-card th,
  .table-card td {
    padding: 4px !important;
    line-height: 1.25 !important;
    white-space: normal !important;
    overflow-wrap: anywhere !important;
    word-break: normal !important;
    vertical-align: top !important;
    border-bottom: 1px solid #E2EAE5 !important;
  }

  th,
  .table-card th {
    color: #214D3E !important;
    background: #EAF4EE !important;
    font-size: 6.5pt !important;
    font-weight: 700 !important;
  }

  tbody tr:nth-child(even) {
    background: #F8FBF9 !important;
  }

  /* Label status pembayaran */
  .status-paid,
  .block-tag {
    display: inline-block !important;
    padding: 2px 4px !important;
    color: #065F46 !important;
    background: #E6F4ED !important;
    border: 1px solid #C8E7D7 !important;
    border-radius: 4px !important;
    font-size: 6.5pt !important;
  }

  /* Laporan dan catatan kaki */
  .report-paper {
    padding: 10px !important;
  }

  .report-intro,
  .report-footer p {
    margin: 6px 0 !important;
    color: #52665D !important;
    font-size: 8pt !important;
  }

  .report-footer {
    display: flex !important;
    justify-content: space-between !important;
    gap: 12px !important;
    margin-top: 12px !important;
    padding-top: 7px !important;
    border-top: 1px solid #DCE7E1 !important;
  }

  .report-footer strong {
    color: #123B31 !important;
  }

  .public-breakdown-row {
    padding: 5px 0 !important;
    border-bottom: 1px solid #E2EAE5 !important;
  }

  .public-footer {
    margin-top: 7px !important;
    padding-top: 5px !important;
    color: #52665D !important;
    border-top: 1px solid #DCE7E1 !important;
    font-size: 7.5pt !important;
  }

  /* Daftar warga dua kolom */
  .resident-grid {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 6px !important;
  }

  .resident-card {
    display: flex !important;
    align-items: center !important;
    gap: 7px !important;
    padding: 7px !important;
    break-inside: avoid !important;
  }

  .resident-card small {
    font-size: 7pt !important;
  }

  .resident-avatar {
    flex: 0 0 28px !important;
    width: 28px !important;
    height: 28px !important;
    background: #E6F4ED !important;
    color: #0F766E !important;
  }

  .recap-page .table-card {
    padding: 0 !important;
  }

  .recap-details-title {
    font-size: 10.5pt !important;
  }

  .report-paper h3 {
    margin-top: 10px !important;
    padding-bottom: 3px !important;
    border-bottom: 1px solid #DCE7E1 !important;
  }

  .empty-table,
  .empty-residents {
    color: #64756D !important;
  }

  .content > *:last-child,
  .report-paper > *:last-child {
    margin-bottom: 0 !important;
  }
}
/* =========================================================
   NAVY BLUE + WHITE — penyegaran visual seluruh aplikasi
   Hanya mengubah tampilan; tidak mengubah state, data, atau alur fitur.
   ========================================================= */
:root {
  --navy: #173B65;
  --navy-deep: #102A43;
  --navy-mid: #245789;
  --blue: #2563EB;
  --blue-soft: #DBEAFE;
  --page-bg: #F4F7FB;
  --surface: #FFFFFF;
  --border-soft: #DCE5EF;
  --text-main: #1F2937;
  --text-muted: #64748B;
  --positive: #15803D;
  --positive-bg: #DCFCE7;
  --negative: #B91C1C;
  --negative-bg: #FEE2E2;
  font-family: 'Inter', sans-serif;
  color-scheme: light;
}
body, .app-shell, .main { background: var(--page-bg) !important; color: var(--text-main) !important; }
.app-shell, .app-shell *, .login-screen, .login-screen * { font-family: 'Inter', sans-serif !important; }
.sidebar { background: var(--navy-deep) !important; color: #F8FAFC !important; border-color: #244563 !important; box-shadow: 8px 0 28px rgba(16,42,67,.06); }
.brand strong, .brand small, .side-label, .sidebar .nav-item, .sidebar .profile, .sidebar .profile small { color: #EAF2FA !important; }
.brand-mark { background: #FFFFFF !important; color: var(--navy) !important; border-radius: 11px !important; }
.sidebar .nav-item { border: 1px solid transparent !important; border-radius: 10px !important; transition: background .18s ease, color .18s ease !important; }
.sidebar .nav-item:hover, .sidebar .nav-item.active { background: rgba(219,234,254,.14) !important; color: #FFFFFF !important; }
.sidebar .nav-item.active { box-shadow: inset 3px 0 0 #93C5FD !important; }
.sidebar .nav-item.active svg, .brand-mark svg { color: #BFDBFE !important; }
.nav-dot, .connection-status span { background: #93C5FD !important; }
.main { min-width: 0; }
.topbar h1, .section-head h2, .form-intro h2, .report-toolbar h2, .public-heading h2 { color: var(--navy-deep) !important; font-family: 'Inter', sans-serif !important; letter-spacing: -.035em; }
.eyebrow, .side-label, .report-kicker { color: #64748B !important; }
.hero-card { background: linear-gradient(125deg, #102A43 0%, #173B65 58%, #2563A6 100%) !important; color: #FFFFFF !important; border: 1px solid rgba(255,255,255,.12) !important; box-shadow: 0 16px 34px rgba(23,59,101,.14); }
.hero-card .eyebrow.light, .hero-card .hero-note { color: #DBEAFE !important; }
.hero-card .sun { background: rgba(191,219,254,.24) !important; }
.hero-card .h1 { background: rgba(7,25,45,.30) !important; }
.hero-card .h2 { background: rgba(147,197,253,.30) !important; }
.stat-card, .big-card, .table-card, .form-card, .add-resident, .resident-card, .expense-form, .history-card, .balance-settings, .report-paper, .public-breakdown { background: #FFFFFF !important; border: 1px solid var(--border-soft) !important; border-radius: 13px !important; box-shadow: 0 5px 18px rgba(16,42,67,.045); }
.stat-card strong, .big-card strong, .total-row strong, .public-kpi strong { color: var(--navy-deep) !important; font-family: 'Inter', sans-serif !important; }
.stat-card small, .big-card small, .muted, .subcopy, .field-hint, .history-empty { color: var(--text-muted) !important; }
.stat-icon, .notebook-icon, .avatar, .resident-avatar { background: var(--blue-soft) !important; color: var(--navy) !important; }
.green, .flow-in { background: var(--positive-bg) !important; color: var(--positive) !important; }
.red, .flow-out { background: var(--negative-bg) !important; color: var(--negative) !important; }
.gold { background: #FEF3C7 !important; color: #92400E !important; }
.primary-btn, .login-btn { background: var(--navy) !important; color: #FFFFFF !important; border: 1px solid var(--navy) !important; border-radius: 9px !important; box-shadow: 0 4px 10px rgba(23,59,101,.12); }
.primary-btn:hover, .login-btn:hover { background: var(--navy-deep) !important; border-color: var(--navy-deep) !important; }
.text-btn { color: var(--blue) !important; }
input, select, textarea, .month-pill, .search, .input-money { border-color: var(--border-soft) !important; background: #FFFFFF !important; color: var(--text-main) !important; border-radius: 9px !important; }
input:focus, select:focus, textarea:focus, .input-money:focus-within { border-color: #60A5FA !important; box-shadow: 0 0 0 3px rgba(37,99,235,.11) !important; }
.input-money span { background: #F8FAFC !important; color: var(--text-muted) !important; border-color: var(--border-soft) !important; }
.tip, .privacy-note { background: #EFF6FF !important; border: 1px solid #BFDBFE !important; color: var(--navy) !important; border-radius: 11px !important; }
.tip p, .privacy-note p { color: #475569 !important; }
.recap-banner { background: linear-gradient(120deg, #102A43, #173B65) !important; color: #FFFFFF !important; border-radius: 13px !important; }
.recap-banner .eyebrow.light, .recap-banner p { color: #DBEAFE !important; }
.outline-light { color: #FFFFFF !important; border-color: #93C5FD !important; border-radius: 8px !important; }
.outline-light:hover { background: rgba(255,255,255,.12) !important; }
.bar { background: #DBEAFE !important; }
.bar i { background: var(--blue) !important; }
th { background: #F1F5F9 !important; color: #475569 !important; }
th, td { border-bottom-color: #E8EEF5 !important; }
tbody tr:hover { background: #F8FAFC !important; }
.block-tag { background: #EFF6FF !important; color: var(--navy) !important; }
.status-paid { background: var(--positive-bg) !important; color: var(--positive) !important; }
.icon-btn, .cancel-btn, .print-btn { border-color: var(--border-soft) !important; border-radius: 8px !important; }
.icon-btn.edit, .print-btn { color: var(--navy) !important; }
.icon-btn.edit { background: #EFF6FF !important; }
.icon-btn.delete { color: var(--negative) !important; background: var(--negative-bg) !important; }
.cancel-btn { background: #FFFFFF !important; color: #475569 !important; }
.toast { background: var(--navy-deep) !important; color: #FFFFFF !important; }
.login-screen { background: var(--page-bg) !important; }
.login-art { background: linear-gradient(145deg, #102A43 0%, #173B65 60%, #2563A6 100%) !important; }
.login-card { background: #FFFFFF !important; border: 1px solid var(--border-soft) !important; border-radius: 18px !important; box-shadow: 0 18px 48px rgba(16,42,67,.10) !important; }
.login-card h1 { color: var(--navy-deep) !important; }
.login-copy, .login-note { color: var(--text-muted) !important; }
.profile { border-color: #31516F !important; }
.mobile-menu-toggle { background: #FFFFFF !important; color: var(--navy) !important; border-color: var(--border-soft) !important; border-radius: 10px !important; }
.mobile-menu-backdrop { background: rgba(16,42,67,.48) !important; }
.connection-status { color: var(--text-muted) !important; }
.public-kpi { border-radius: 12px !important; }
.public-kpi.income { background: #EFF6FF !important; color: var(--navy) !important; }
.public-kpi.expense { background: #FEF2F2 !important; color: #991B1B !important; }
.public-kpi.balance { background: #E0F2FE !important; color: #075985 !important; }
@media screen and (max-width: 760px) {
  .main { padding: 20px 14px !important; }
  .topbar { margin-bottom: 22px !important; }
  .topbar h1 { font-size: clamp(21px, 6vw, 27px) !important; }
  .hero-card { min-height: 175px !important; padding: 22px !important; }
  .hero-number { font-size: clamp(27px, 8vw, 34px) !important; }
  .stat-grid { gap: 10px !important; margin-bottom: 25px !important; }
  .stat-card, .big-card { padding: 14px !important; }
  .form-card { padding: 17px !important; }
  .section-head { gap: 10px !important; flex-wrap: wrap !important; }
  .table-card { border-radius: 10px !important; }
  .login-card { margin: 14px !important; }
}


        /* =========================================================
           FIX TEMA NAVY BLUE — banner arus kas, laporan, dan cetak PDF
           ========================================================= */
        .recap-banner,
        .recap-banner.cashflow-banner,
        .cashflow-banner,
        .report-heading {
          background: linear-gradient(125deg, #102A43 0%, #173B65 58%, #2563A6 100%) !important;
          color: #FFFFFF !important;
          border-color: #245789 !important;
        }
        .recap-banner h2,
        .recap-banner p,
        .cashflow-banner .eyebrow,
        .cashflow-banner h2,
        .cashflow-banner p,
        .report-heading .report-kicker,
        .report-heading h1,
        .report-heading p {
          color: #FFFFFF !important;
        }
        /* Label LAPORAN PERIODE disamakan dengan teks ringkasan */
        .recap-banner .eyebrow.light,
        .recap-banner p,
        .cashflow-banner p { color: #DBEAFE !important; }
        .report-heading { border-bottom-color: #93C5FD !important; }

        @media print {
          .report-toolbar { border-bottom-color: #173B65 !important; }
          .report-toolbar h2,
          .public-heading h2,
          .recap-banner h2,
          .hero-card h2,
          .report-heading h1,
          .section-head h2,
          .report-paper h3,
          .public-breakdown h2,
          .big-card strong,
          .public-kpi strong,
          .report-stats b,
          .report-footer strong {
            color: #102A43 !important;
          }
          .recap-banner,
          .hero-card,
          .report-heading,
          .public-heading {
            color: #102A43 !important;
            background: #EFF6FF !important;
            border: 1px solid #BFDBFE !important;
          }
          .recap-banner p,
          .recap-banner .eyebrow.light,
          .hero-card p,
          .report-heading p,
          .report-toolbar .subcopy,
          .public-heading p { color: #475569 !important; }
          .eyebrow,
          .report-kicker { color: #245789 !important; }
          .report-heading { border-bottom: 2px solid #173B65 !important; }
          .report-heading .report-kicker,
          .report-heading h1,
          .report-heading p { color: #102A43 !important; }
          .report-stats div { background: #EFF6FF !important; }
          .section-head { border-bottom-color: #DCE5EF !important; }
          .report-paper h3 { border-bottom-color: #DCE5EF !important; }
          th, .table-card th {
            color: #173B65 !important;
            background: #EFF6FF !important;
          }
          tbody tr:nth-child(even) { background: #F8FAFC !important; }
          .status-paid, .block-tag {
            color: #166534 !important;
            background: #DCFCE7 !important;
            border-color: #BBF7D0 !important;
          }
          .report-footer { border-top-color: #DCE5EF !important; }
        }


        /* Navbar mobile memiliki satu sumber aturan di src/styles.css. */

        /* Pintasan halaman tambahan di beranda */
        .home-shortcuts { margin: 22px 0 26px; }
        .home-shortcuts-heading { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
        .home-shortcuts-heading h2 { margin:4px 0 0; font-size:18px; color:#102A43; }
        .home-shortcuts-grid { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:10px; }
        .home-shortcut {
          display:flex; align-items:center; gap:11px; min-width:0; text-align:left;
          padding:13px 12px; border:1px solid #DCE5EF; border-radius:15px;
          background:#FFFFFF; color:#102A43; cursor:pointer; transition:transform .18s ease, box-shadow .18s ease;
        }
        .home-shortcut:hover { transform:translateY(-2px); box-shadow:0 8px 22px rgba(16,42,67,.08); }
        .home-shortcut-icon {
          width:40px; height:40px; flex:0 0 40px; display:grid; place-items:center;
          border-radius:12px; background:#EAF2FC; color:#173B65;
        }
        .home-shortcut b { display:block; font-size:12px; line-height:1.3; }
        .home-shortcut small { display:block; margin-top:3px; color:#64748B; font-size:10px; line-height:1.3; }
        .home-shortcut-logout .home-shortcut-icon { background:#FEF2F2; color:#B91C1C; }
        .home-shortcut-logout b { color:#991B1B; }

        @media screen and (max-width:800px) {
          /* Pada mobile, navigasi samping tidak digunakan lagi */
          .sidebar, .mobile-menu-backdrop, .mobile-menu-toggle { display:none !important; }
          .app-shell { padding-bottom:100px !important; }
          .main { margin-left:0 !important; width:100% !important; }
          .topbar { padding-left:18px !important; padding-right:18px !important; }
          .home-shortcuts { margin:17px 0 22px; }
          .home-shortcuts-heading { margin-bottom:9px; }
          .home-shortcuts-heading h2 { font-size:16px; }
          .home-shortcuts-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; }
          .home-shortcut { min-height:66px; padding:10px; gap:9px; border-radius:13px; }
          .home-shortcut-icon { width:36px; height:36px; flex-basis:36px; border-radius:11px; }
          .home-shortcut b { font-size:11px; }
          .home-shortcut small { font-size:9px; }
          .hero-card { padding: 12px 15px !important; min-height: 0 !important; border-radius: 13px !important; }
          .hero-card .hero-number { font-size: clamp(23px, 6vw, 29px) !important; line-height: 1.2 !important; margin: 5px 0 !important; }
          .hero-card .hero-note { font-size: 11px !important; }
          /* Rincian iuran pada kartu Saldo Kas Berjalan */
          .hero-income-details { display: flex; flex-direction: column; gap: 7px; margin-top: 14px; padding-top: 11px; border-top: 1px solid rgba(255,255,255,.22); font-family: inherit; font-size: 12px; font-weight: 400; line-height: 1.5; color: #DBEAFE; }
          .hero-income-details > div { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
          .hero-income-details span,
          .hero-income-details b { font-family: inherit; font-size: inherit; font-weight: inherit; color: inherit; }
          .hero-income-details b { text-align: right; white-space: nowrap; }
          .hero-art { display:none !important; }
          .stat-grid { gap:9px !important; }
          .stat-card { padding:12px !important; }
          .stat-card strong { font-size:17px !important; }
        }
          .recap-income-details { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 7px 0 10px; }
          .recap-income-details span { color: #64748B; font-size: 10px; line-height: 1.5; }
        @media screen and (max-width:800px) {
          .recap-income-details { gap: 3px 9px; }
          .recap-income-details span { font-size: 9px; }}
        @media screen and (max-width:380px) {
          .home-shortcut { gap:7px; padding:9px 8px; }
          .home-shortcut-icon { width:32px; height:32px; flex-basis:32px; }
          .home-shortcut b { font-size:10px; }
          .home-shortcut small { font-size:9px; }
        }
        @media print {
          .home-shortcuts, .mobile-floating-nav { display:none !important; }
        }
        @media screen and (max-width:800px) {
          .hero-income-details { gap: 6px; margin-top: 11px; padding-top: 9px; font-size: 11px; }
        }
      /* Rincian iuran ringkas pada kartu rekap */
.recap-income-details {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 15px;
  padding-top: 12px;
  border-top: 1px solid #e2e8f0;
  font-size: 12px;
  line-height: 1.5;
  color: #64748b;
}

.recap-income-details > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.recap-income-details span {
  font-size: 12px;
  font-weight: 400;
}

.recap-income-details b {
  color: #173b65;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

/* Ukuran kartu rekap di HP */
@media screen and (max-width: 760px) {
  .recap-grid {
    grid-template-columns: 1fr !important;
    gap: 10px !important;
  }

  .recap-grid .big-card {
    padding: 14px !important;
  }

  .recap-grid .big-card strong {
    font-size: 23px !important;
    margin: 7px 0 10px !important;
  }

  .recap-income-details {
    margin-top: 12px;
    padding-top: 10px;
    gap: 5px;
  }
}
/* =====================================
   PERAPIAN PILIH PERIODE RINGKASAN PUBLIK
   ===================================== */

.public-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.public-controls {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.public-controls label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 195px;
  font-size: 13px;
  font-weight: 600;
  color: #475569;
}

.public-controls select {
  width: 100%;
  min-width: 195px;
  min-height: 48px;
  padding: 0 14px;
  font-size: 15px;
  font-weight: 500;
  border: 1px solid #DCE5EF;
  border-radius: 10px;
  background: #FFFFFF;
  color: #102A43;
  cursor: pointer;
}

.public-controls .primary-btn {
  min-height: 48px;
  padding: 0 18px;
  white-space: nowrap;
}

/* Tampilan HP */
@media screen and (max-width: 760px) {
  .public-heading {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 18px;
  }

  .public-controls {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    gap: 12px;
  }

  .public-controls label {
    width: 100%;
    min-width: 0;
    font-size: 13px;
  }

  .public-controls select {
    width: 100%;
    min-width: 0;
    min-height: 48px;
    font-size: 15px;
  }

  .public-controls .primary-btn {
    width: 100%;
    min-height: 46px;
    justify-content: center;
  }
}


        /* CSS catatan pembayaran dan popup detail */
/* Beranda mobile: catatan pembayaran ringkas tanpa scroll horizontal */
@media screen and (max-width: 760px) {
  .recent-payment-card { overflow: visible !important; }
  .recent-payment-table { width: 100% !important; min-width: 0 !important; table-layout: fixed !important; }
  .recent-payment-table th:nth-child(4),
  .recent-payment-table td:nth-child(4),
  .recent-payment-table th:nth-child(5),
  .recent-payment-table td:nth-child(5),
  .recent-payment-table th:nth-child(6),
  .recent-payment-table td:nth-child(6),
  .recent-payment-table th:nth-child(8),
  .recent-payment-table td:nth-child(8) { display: none !important; }
  .recent-payment-table th:nth-child(1),
  .recent-payment-table td:nth-child(1) { width: 22%; }
  .recent-payment-table th:nth-child(2),
  .recent-payment-table td:nth-child(2) { width: 34%; }
  .recent-payment-table th:nth-child(3),
  .recent-payment-table td:nth-child(3) { width: 18%; }
  .recent-payment-table th:nth-child(7),
  .recent-payment-table td:nth-child(7) { width: 26%; }
  .recent-payment-table td { padding: 11px 7px !important; font-size: 11px !important; white-space: normal !important; overflow-wrap: anywhere !important; }
  .recent-payment-table th { padding: 9px 7px !important; font-size: 10px !important; }
  .recent-payment-row { cursor: pointer; }
  .recent-payment-row:active { background: #EFF6FF !important; }
  .recent-payment-table td:nth-child(2) b { display: block; line-height: 1.35; }
}
.payment-detail-backdrop {
  position: fixed; inset: 0; z-index: 9999; display: flex;
  align-items: center; justify-content: center; padding: 18px;
  background: rgba(15, 32, 52, .55); backdrop-filter: blur(3px);
}
.payment-detail-modal {
  position: relative; width: min(100%, 430px); max-height: 90vh; overflow-y: auto;
  padding: 24px; border: 1px solid #DCE5EF; border-radius: 18px;
  background: #FFFFFF; color: #1F2937; box-shadow: 0 22px 65px rgba(16,42,67,.22);
}
.payment-detail-modal h2 { margin: 5px 0 18px; color: #102A43; font-size: 21px; }
.payment-detail-close {
  position: absolute; top: 14px; right: 14px; display: grid; place-items: center;
  width: 34px; height: 34px; border: 1px solid #DCE5EF; border-radius: 9px;
  background: #F8FAFC; color: #475569; cursor: pointer;
}
.payment-detail-person {
  display: flex; justify-content: space-between; align-items: center; gap: 10px;
  padding: 13px; margin-bottom: 13px; border-radius: 11px; background: #EFF6FF;
}
.payment-detail-person b { color: #102A43; }
.payment-detail-person span { color: #173B65; font-size: 12px; font-weight: 700; }
.payment-detail-lines { display: grid; gap: 0; }
.payment-detail-lines div {
  display: flex; justify-content: space-between; gap: 12px; padding: 10px 2px;
  border-bottom: 1px solid #E8EEF5; font-size: 13px;
}
.payment-detail-lines span { color: #64748B; }
.payment-detail-lines b { text-align: right; color: #1F2937; }
.payment-detail-total {
  display: flex; justify-content: space-between; align-items: center; gap: 12px;
  margin-top: 14px; padding: 14px; border-radius: 11px; background: #F1F5F9;
}
.payment-detail-total strong { color: #102A43; font-size: 18px; }
.payment-detail-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
.payment-detail-actions button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
@media screen and (max-width: 480px) {
  .payment-detail-modal { padding: 20px 16px; border-radius: 15px; }
  .payment-detail-actions {
    display: grid;
    grid-template-columns: 1fr 1fr 1.2fr;
    gap: 8px;
  }
  .payment-detail-actions button {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: 40px;
    padding: 10px 9px;
    font-size: 12px;
    line-height: 1.2;
    white-space: nowrap;
  }
  .payment-detail-actions .icon-btn.delete {
    width: 100%;
    height: auto;
    min-height: 40px;
    padding: 10px 9px;
    border-radius: 9px;
    gap: 6px;
    font-size: 12px;
  }
}


/* Rekap bulanan per warga: baris responsif dan popup hanya-baca */
.recap-payment-row { cursor: pointer; }
.recap-payment-row:active { background: #EFF6FF !important; }
.recap-payment-actions { display: flex; justify-content: flex-end; }
@media screen and (max-width: 760px) {
  .recap-payment-card { overflow: visible !important; }
  .recap-payment-table { width: 100% !important; min-width: 0 !important; table-layout: fixed !important; }
  .recap-payment-table th:nth-child(3), .recap-payment-table td:nth-child(3),
  .recap-payment-table th:nth-child(5), .recap-payment-table td:nth-child(5),
  .recap-payment-table th:nth-child(6), .recap-payment-table td:nth-child(6),
  .recap-payment-table th:nth-child(7), .recap-payment-table td:nth-child(7) { display: none !important; }
  .recap-payment-table th:nth-child(1), .recap-payment-table td:nth-child(1) { width: 18%; }
  .recap-payment-table th:nth-child(2), .recap-payment-table td:nth-child(2) { width: 28%; }
  .recap-payment-table th:nth-child(4), .recap-payment-table td:nth-child(4) { width: 16%; }
  .recap-payment-table th:nth-child(8), .recap-payment-table td:nth-child(8) { width: 23%; }
  .recap-payment-table th:nth-child(9), .recap-payment-table td:nth-child(9) { width: 15%; }
  .recap-payment-table td { padding: 11px 6px !important; font-size: 10px !important; white-space: normal !important; overflow-wrap: anywhere !important; }
  .recap-payment-table th { padding: 9px 6px !important; font-size: 9px !important; }
  .recap-payment-table td:nth-child(2) b { display: block; line-height: 1.35; }
  .recap-payment-table .status-paid { font-size: 9px; padding: 4px 5px; white-space: nowrap; }
}
/* Toolbar rincian iuran */
.recap-detail-head {
  align-items: flex-end;
  gap: 14px;
}

.recap-detail-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.recap-resident-search {
  min-width: 210px;
}

.recap-status-filter {
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--white);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}

.recap-detail-export {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--white);
  color: var(--dark);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

/* Status belum lunas */
.status-unpaid {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 7px;
  border-radius: 20px;
  background: #FEE2E2;
  color: #B91C1C;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.recap-unpaid-row {
  background: #FFFAFA;
}

/* Tampilan mobile */
@media screen and (max-width: 760px) {

  .recap-detail-head {
    display: block;
  }

  .recap-detail-toolbar {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(112px, .85fr);
    gap: 7px;
    margin-top: 12px;
    width: 100%;
  }

  .recap-resident-search {
    min-width: 0;
    width: 100%;
    grid-column: 1 / -1;
  }

  .recap-resident-search input {
    min-width: 0;
    width: 100%;
    font-size: 12px;
  }

  .recap-status-filter {
    width: 100%;
    min-width: 0;
    min-height: 38px;
    padding: 0 8px;
    font-size: 11px;
  }

  .recap-detail-export {
    width: 100%;
    min-height: 36px;
    padding: 0 7px;
    font-size: 11px;
  }
}
/* Samakan ukuran status Belum Lunas dengan Lunas di mobile */
@media screen and (max-width: 760px) {
  .status-unpaid {
    display: inline-flex !important;
    align-items: center;
    justify-content: center;
    width: auto !important;
    min-width: 0 !important;
    max-width: 100%;
    padding: 3px 7px !important;
    font-size: 11px !important;
    line-height: 1.3 !important;
    font-weight: 700;
    border-radius: 20px;
    white-space: nowrap;
    box-sizing: border-box;
  }
}
/* Samakan ukuran label Lunas dan Belum Lunas */
.recap-payment-table .status-paid,
.recap-payment-table .status-unpaid {
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  width: auto !important;
  min-width: 0 !important;
  max-width: none !important;
  padding: 3px 7px !important;
  font-size: 11px !important;
  line-height: 1.3 !important;
  font-weight: 600 !important;
  border-radius: 20px !important;
  white-space: nowrap !important;
  box-sizing: border-box;
}

/* Warna status tetap berbeda */
.recap-payment-table .status-unpaid {
  background: #FEE2E2 !important;
  color: #B91C1C !important;
}

/* Perbaikan khusus mobile */
@media screen and (max-width: 760px) {
  .recap-payment-table td[data-label="Status"] {
    text-align: center !important;
    padding-left: 3px !important;
    padding-right: 3px !important;
  }

  .recap-payment-table .status-paid,
  .recap-payment-table .status-unpaid {
    font-size: 10px !important;
    padding: 3px 5px !important;
  }

  /* Filter status lebih ringkas */
  .recap-detail-toolbar {
    display: grid !important;
    grid-template-columns: 1fr 140px !important;
    gap: 7px !important;
    align-items: center;
  }

  .recap-resident-search {
    grid-column: 1 / -1;
  }

  .recap-status-filter {
    width: 140px !important;
    max-width: 140px !important;
    min-width: 0 !important;
    height: 38px !important;
    min-height: 38px !important;
    padding: 0 8px !important;
    font-size: 11px !important;
    border-radius: 9px !important;
    box-shadow: none !important;
  }
}
/* Perbaikan lebar toolbar Rincian Iuran mobile */
@media screen and (max-width: 760px) {

  .recap-payment-card,
  .recap-detail-head,
  .recap-detail-toolbar {
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
  }

  .recap-detail-head {
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
    overflow: hidden;
  }

  .recap-detail-toolbar {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) minmax(0, 125px) !important;
    gap: 7px !important;
    padding: 0 !important;
    margin: 10px 0 0 !important;
  }

  /* Kolom pencarian */
  .recap-resident-search {
    grid-column: 1 / -1 !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
  }

  .recap-resident-search input {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }

  /* Filter status */
  .recap-detail-toolbar .recap-status-filter {
    grid-column: 1 / 2 !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    height: 36px !important;
    min-height: 36px !important;
    padding: 0 7px !important;
    margin: 0 !important;
    font-size: 11px !important;
    box-sizing: border-box !important;
  }

  /* Mencegah elemen anak memperlebar kartu */
  .recap-detail-toolbar > * {
    min-width: 0 !important;
    max-width: 100% !important;
  }

  .recap-detail-toolbar select {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Kartu tabel tidak melewati layar */
  .recap-payment-card {
    overflow-x: auto !important;
  }
}

/* Final mobile sizing: status badge must fit entirely inside its table cell */
.recap-payment-table .status-paid,
.recap-payment-table .status-unpaid,
.recap-payment-modal .status-paid,
.recap-payment-modal .status-unpaid {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: auto !important;
  min-width: 0 !important;
  max-width: 100% !important;
  box-sizing: border-box !important;
  padding: 3px 6px !important;
  border-radius: 999px !important;
  font-size: 10px !important;
  line-height: 1.2 !important;
  font-weight: 600 !important;
  white-space: normal !important;
  text-align: center !important;
  overflow-wrap: anywhere !important;
}

.recap-payment-table .status-unpaid,
.recap-payment-modal .status-unpaid {
  background: #FEE2E2 !important;
  color: #B91C1C !important;
}

@media screen and (max-width: 760px) {
  .recap-payment-card { width: 100% !important; max-width: 100% !important; overflow: hidden !important; }
  .recap-payment-table { width: 100% !important; max-width: 100% !important; min-width: 0 !important; table-layout: fixed !important; }
  .recap-payment-table th:nth-child(9),
  .recap-payment-table td:nth-child(9) { width: 17% !important; padding-left: 2px !important; padding-right: 2px !important; text-align: center !important; }
  .recap-payment-table th:nth-child(1), .recap-payment-table td:nth-child(1) { width: 16% !important; }
  .recap-payment-table th:nth-child(2), .recap-payment-table td:nth-child(2) { width: 29% !important; }
  .recap-payment-table th:nth-child(4), .recap-payment-table td:nth-child(4) { width: 15% !important; }
  .recap-payment-table th:nth-child(8), .recap-payment-table td:nth-child(8) { width: 23% !important; }
  .recap-payment-table .status-paid,
  .recap-payment-table .status-unpaid { font-size: 8px !important; padding: 2px 3px !important; letter-spacing: -.2px !important; }
  .recap-detail-head, .recap-detail-toolbar { width: 100% !important; max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important; }
  .recap-detail-toolbar { grid-template-columns: minmax(0, 1fr) 112px !important; }
  .recap-detail-toolbar .recap-status-filter { width: 112px !important; max-width: 112px !important; min-width: 0 !important; height: 34px !important; min-height: 34px !important; padding: 0 5px !important; font-size: 10px !important; }
  .recap-payment-modal .payment-detail-lines > div { gap: 12px; }
  .recap-payment-modal .payment-detail-lines b { text-align: right; }
}
/* Tombol aksi popup rekap iuran */
.recap-payment-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 9px;
}

.recap-payment-actions button {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 14px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
}

/* Khusus tampilan mobile */
@media screen and (max-width: 480px) {

  .recap-payment-modal {
    width: 100%;
    max-width: 390px;
    padding: 20px 15px;
    box-sizing: border-box;
  }

  .recap-payment-actions {
    display: grid !important;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px;
    width: 100%;
  }

  .recap-payment-actions button {
    width: 100% !important;
    min-width: 0 !important;
    min-height: 39px;
    padding: 8px 4px !important;
    font-size: 11px !important;
    white-space: nowrap;
    gap: 4px;
    box-sizing: border-box;
  }

  .recap-payment-actions button svg {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
  }

  .recap-payment-actions .icon-btn.delete {
    background: #FEE2E2 !important;
    color: #B91C1C !important;
    border: 1px solid #FECACA !important;
  }

}

/* Dropdown popup kustom — tema Navy Blue + Putih */
.themed-dropdown {
  position: relative;
  display: block;
  width: 100%;
  min-width: 0;
  color: #102A43;
  z-index: 20;
}
.themed-dropdown-trigger {
  width: 100% !important;
  min-width: 0 !important;
  min-height: 44px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 10px !important;
  padding: 0 13px !important;
  border: 1px solid #C9D8E8 !important;
  border-radius: 10px !important;
  background: #FFFFFF !important;
  color: #102A43 !important;
  box-shadow: 0 1px 3px rgba(16,42,67,.05) !important;
  font: 600 13px/1.25 Inter, sans-serif !important;
  text-align: left !important;
  cursor: pointer;
}
.themed-dropdown-trigger:focus-visible {
  outline: none !important;
  border-color: #2563A6 !important;
  box-shadow: 0 0 0 3px rgba(37,99,166,.14) !important;
}
.themed-dropdown-trigger:disabled {
  background: #F1F5F9 !important;
  color: #94A3B8 !important;
  border-color: #E2E8F0 !important;
  cursor: not-allowed;
}
.themed-dropdown-value {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.themed-dropdown-trigger > svg {
  flex: 0 0 auto;
  color: #173B65;
  transition: transform .18s ease;
}
.themed-dropdown.is-open { z-index: 100001; }
.themed-dropdown.is-open .themed-dropdown-trigger > svg { transform: rotate(180deg); }
.themed-dropdown-menu {
  position: absolute;
  top: calc(100% + 7px);
  left: 0;
  right: 0;
  z-index: 100002;
  max-height: min(310px, 52vh);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 6px;
  border: 1px solid #DCE5EF;
  border-radius: 12px;
  background: #FFFFFF;
  box-shadow: 0 16px 38px rgba(16,42,67,.18);
  animation: themedDropdownIn .14s ease-out;
}
@keyframes themedDropdownIn {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}
.themed-dropdown-option {
  width: 100%;
  min-height: 42px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 11px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #334155;
  font: 500 13px/1.3 Inter, sans-serif;
  text-align: left;
  cursor: pointer;
}
.themed-dropdown-option:hover,
.themed-dropdown-option:focus-visible {
  outline: none;
  background: #F1F5F9;
  color: #102A43;
}
.themed-dropdown-option.selected {
  background: #EFF6FF;
  color: #173B65;
  font-weight: 700;
}
.themed-dropdown-option.selected svg { color: #2563A6; flex: 0 0 auto; }
.recap-detail-head,
.recap-detail-toolbar { overflow: visible !important; }
.recap-detail-toolbar .themed-dropdown { min-width: 0; }
.recap-detail-toolbar .recap-status-filter .themed-dropdown-trigger,
.recap-detail-toolbar .recap-block-filter .themed-dropdown-trigger {
  min-height: 43px !important;
  font-size: 13px !important;
}
@media screen and (max-width: 760px) {
  .themed-dropdown-trigger { min-height: 46px !important; font-size: 14px !important; padding: 0 11px !important; }
  .themed-dropdown-menu { max-height: min(270px, 46vh); padding: 6px; border-radius: 11px; }
  .themed-dropdown-option { min-height: 44px; padding: 10px 11px; font-size: 14px; }
  .recap-detail-toolbar {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
    align-items: center !important;
    gap: 8px !important;
  }
  .recap-detail-toolbar .recap-resident-search {
    grid-column: 1 / -1 !important;
    width: 100% !important;
  }
  .recap-detail-toolbar .recap-status-filter,
  .recap-detail-toolbar .recap-block-filter {
    grid-column: auto !important;
    width: 100% !important;
    max-width: none !important;
    min-width: 0 !important;
  }
  .recap-detail-toolbar .recap-status-filter .themed-dropdown-trigger,
  .recap-detail-toolbar .recap-block-filter .themed-dropdown-trigger {
    min-height: 43px !important;
    padding: 0 9px !important;
    font-size: 13px !important;
  }
}

/* =====================================================
   FIX LAYOUT FILTER: tidak saling menumpuk di desktop/HP
   ===================================================== */
.resident-toolbar {
  display: grid !important;
  grid-template-columns: minmax(180px, 1fr) minmax(125px, 150px) minmax(145px, 170px) auto auto !important;
  align-items: center !important;
  gap: 9px !important;
  width: 100% !important;
  min-width: 0 !important;
}
.resident-toolbar > * {
  min-width: 0 !important;
  max-width: 100% !important;
  box-sizing: border-box !important;
}
.resident-toolbar .resident-search {
  grid-column: auto !important;
  width: 100% !important;
  min-width: 0 !important;
}
.resident-toolbar .resident-filter {
  position: relative !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  flex: initial !important;
}
.resident-toolbar .resident-filter .themed-dropdown-trigger {
  width: 100% !important;
  min-width: 0 !important;
  min-height: 42px !important;
  padding-left: 10px !important;
  padding-right: 9px !important;
  font-size: 12px !important;
}
.resident-toolbar .print-btn {
  justify-self: start !important;
  white-space: nowrap !important;
}
.resident-toolbar .result-count {
  justify-self: end !important;
  white-space: nowrap !important;
}

/* Filter bulan tetap satu kolom dan tidak bertumpuk dengan tombol ekspor. */
.recap-banner,
.recap-actions,
.recap-period-label {
  min-width: 0 !important;
}
.recap-actions {
  display: flex !important;
  align-items: flex-end !important;
  flex-wrap: wrap !important;
  gap: 9px !important;
}
.recap-actions .recap-period-label {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) !important;
  flex: 1 1 160px !important;
  min-width: 0 !important;
}
.recap-actions .recap-period-select {
  display: block !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
}
.recap-actions > button {
  flex: 0 1 auto !important;
  min-width: 0 !important;
}

@media screen and (max-width: 760px) {
  .resident-toolbar {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
    gap: 8px !important;
    margin-top: 14px !important;
  }
  .resident-toolbar .resident-search {
    grid-column: 1 / -1 !important;
  }
  .resident-toolbar .resident-block-filter,
  .resident-toolbar .resident-subblock-filter {
    grid-column: auto !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
  }
  .resident-toolbar .resident-filter .themed-dropdown-trigger {
    min-height: 42px !important;
    padding: 0 8px !important;
    font-size: 12px !important;
  }
  .resident-toolbar .print-btn {
    grid-column: 1 / 2 !important;
    width: 100% !important;
    justify-content: center !important;
  }
  .resident-toolbar .result-count {
    grid-column: 2 / 3 !important;
    justify-self: end !important;
  }

  .recap-actions {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) !important;
    width: 100% !important;
    gap: 9px !important;
  }
  .recap-actions .recap-period-label {
    display: grid !important;
    grid-column: 1 / -1 !important;
    width: 100% !important;
    min-width: 0 !important;
  }
  .recap-actions .recap-period-select {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
  }
  .recap-actions > button {
    width: 100% !important;
    min-width: 0 !important;
    justify-content: center !important;
  }
}


/* FINAL FIX: ukuran filter Status dan Blok pada Rekap Bulanan */
.recap-detail-toolbar {
  display: grid !important;
  grid-template-columns: minmax(190px, 1.35fr) minmax(135px, 1fr) minmax(125px, 1fr) !important;
  align-items: stretch !important;
  gap: 8px !important;
  width: 100% !important;
  min-width: 0 !important;
  box-sizing: border-box !important;
}
.recap-detail-toolbar .recap-resident-search,
.recap-detail-toolbar > .recap-status-filter,
.recap-detail-toolbar > .recap-block-filter {
  width: 100% !important;
  max-width: 100% !important;
  min-width: 0 !important;
  height: 43px !important;
  min-height: 43px !important;
  max-height: 43px !important;
  margin: 0 !important;
  box-sizing: border-box !important;
}
.recap-detail-toolbar > .recap-status-filter,
.recap-detail-toolbar > .recap-block-filter {
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
}
.recap-detail-toolbar .recap-status-filter .themed-dropdown-trigger,
.recap-detail-toolbar .recap-block-filter .themed-dropdown-trigger {
  display: flex !important;
  width: 100% !important;
  min-width: 0 !important;
  height: 43px !important;
  min-height: 43px !important;
  max-height: 43px !important;
  padding: 0 10px !important;
  box-sizing: border-box !important;
  font-size: 13px !important;
  line-height: 1.2 !important;
}
.recap-detail-toolbar .recap-status-filter .themed-dropdown-value,
.recap-detail-toolbar .recap-block-filter .themed-dropdown-value {
  min-width: 0 !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}
@media screen and (max-width: 760px) {
  .recap-detail-toolbar {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
    align-items: stretch !important;
    gap: 8px !important;
    width: 100% !important;
    margin-top: 10px !important;
  }
  .recap-detail-toolbar .recap-resident-search {
    grid-column: 1 / -1 !important;
    width: 100% !important;
    height: 42px !important;
    min-height: 42px !important;
    max-height: 42px !important;
  }
  .recap-detail-toolbar > .recap-status-filter,
  .recap-detail-toolbar > .recap-block-filter {
    grid-column: auto !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    height: 42px !important;
    min-height: 42px !important;
    max-height: 42px !important;
  }
  .recap-detail-toolbar .recap-status-filter .themed-dropdown-trigger,
  .recap-detail-toolbar .recap-block-filter .themed-dropdown-trigger {
    width: 100% !important;
    min-width: 0 !important;
    height: 42px !important;
    min-height: 42px !important;
    max-height: 42px !important;
    padding: 0 8px !important;
    font-size: 12px !important;
  }
  .recap-detail-toolbar .recap-status-filter .themed-dropdown-trigger > svg,
  .recap-detail-toolbar .recap-block-filter .themed-dropdown-trigger > svg {
    width: 15px !important;
    height: 15px !important;
    margin-left: 5px !important;
  }
}



/* =========================================================
   FINAL MOBILE FILTER FIX — warga dan rekap bulanan
   Menetralkan style filter lama agar tidak muncul bingkai/
   panah ganda dan memastikan setiap kontrol berada di kolomnya.
   ========================================================= */
.resident-toolbar {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
  align-items: center !important;
  gap: 9px !important;
  width: 100% !important;
  min-width: 0 !important;
  box-sizing: border-box !important;
}
.resident-toolbar > * {
  min-width: 0 !important;
  max-width: 100% !important;
  box-sizing: border-box !important;
}
.resident-toolbar .resident-search {
  grid-column: 1 / -1 !important;
  width: 100% !important;
  min-width: 0 !important;
}
.resident-toolbar .resident-filter {
  display: block !important;
  position: relative !important;
  grid-column: auto !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  min-height: 0 !important;
  height: auto !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
}
.resident-toolbar .resident-filter::before,
.resident-toolbar .resident-filter::after {
  content: none !important;
  display: none !important;
}
.resident-toolbar .resident-filter .themed-dropdown-trigger {
  appearance: none !important;
  -webkit-appearance: none !important;
  display: flex !important;
  position: relative !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  height: 44px !important;
  min-height: 44px !important;
  max-height: 44px !important;
  margin: 0 !important;
  padding: 0 10px !important;
  box-sizing: border-box !important;
  border: 1px solid #C9D8E8 !important;
  border-radius: 10px !important;
  background: #FFFFFF !important;
  box-shadow: 0 1px 3px rgba(16,42,67,.05) !important;
  font-size: 13px !important;
}
.resident-toolbar .resident-filter .themed-dropdown-trigger::before,
.resident-toolbar .resident-filter .themed-dropdown-trigger::after {
  content: none !important;
  display: none !important;
}
.resident-toolbar .resident-filter .themed-dropdown-value {
  flex: 1 1 auto !important;
  min-width: 0 !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}
.resident-toolbar .resident-filter .themed-dropdown-trigger > svg {
  display: block !important;
  flex: 0 0 16px !important;
  width: 16px !important;
  height: 16px !important;
  margin: 0 0 0 5px !important;
}
.resident-toolbar .print-btn {
  grid-column: 1 / 2 !important;
  justify-self: stretch !important;
  width: 100% !important;
  min-width: 0 !important;
}
.resident-toolbar .result-count {
  grid-column: 2 / 3 !important;
  justify-self: end !important;
  white-space: nowrap !important;
}

/* Filter bulan dan tombol ekspor pada banner Rekap Bulanan */
.recap-page .recap-banner {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) !important;
  align-items: start !important;
  gap: 14px !important;
  width: 100% !important;
  min-width: 0 !important;
  box-sizing: border-box !important;
}
.recap-page .recap-banner > * {
  min-width: 0 !important;
  max-width: 100% !important;
}
.recap-page .recap-actions {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) !important;
  align-items: stretch !important;
  gap: 9px !important;
  width: 100% !important;
  min-width: 0 !important;
  margin: 0 !important;
}
.recap-page .recap-actions .recap-period-label {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) !important;
  gap: 6px !important;
  width: 100% !important;
  min-width: 0 !important;
  margin: 0 !important;
  box-sizing: border-box !important;
}
.recap-page .recap-actions .recap-period-select,
.recap-page .recap-actions .recap-period-select .themed-dropdown-trigger {
  display: flex !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  box-sizing: border-box !important;
}
.recap-page .recap-actions .recap-period-select::before,
.recap-page .recap-actions .recap-period-select::after {
  content: none !important;
  display: none !important;
}
.recap-page .recap-actions > button {
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  justify-content: center !important;
  box-sizing: border-box !important;
}

@media screen and (max-width: 760px) {
  .resident-toolbar {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
    gap: 8px !important;
  }
  .resident-toolbar .resident-search {
    grid-column: 1 / -1 !important;
  }
  .resident-toolbar .resident-block-filter,
  .resident-toolbar .resident-subblock-filter {
    grid-column: auto !important;
    width: 100% !important;
    min-width: 0 !important;
  }
  .resident-toolbar .resident-filter .themed-dropdown-trigger {
    height: 43px !important;
    min-height: 43px !important;
    max-height: 43px !important;
    padding: 0 8px !important;
    font-size: 12px !important;
  }
  .resident-toolbar .print-btn {
    grid-column: 1 / 2 !important;
  }
  .resident-toolbar .result-count {
    grid-column: 2 / 3 !important;
  }
  .recap-page .recap-banner {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) !important;
    gap: 12px !important;
    padding: 18px !important;
  }
  .recap-page .recap-actions {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) !important;
    gap: 8px !important;
    width: 100% !important;
  }
  .recap-page .recap-actions .recap-period-label,
  .recap-page .recap-actions .recap-period-select {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
  }
  .recap-page .recap-actions > button {
    width: 100% !important;
    min-height: 42px !important;
  }
}


  .cashflow-transaction-card.is-clickable { cursor:pointer; transition:border-color .16s ease, box-shadow .16s ease; }
  .cashflow-transaction-card.is-clickable:hover { border-color:#9BB8D8; box-shadow:0 4px 14px rgba(23,59,101,.08); }
  .cashflow-tap-hint { color:#8792A0; font-size:10px; font-weight:500; }
  .cashflow-detail-backdrop { position:fixed; inset:0; z-index:100010; display:flex; align-items:center; justify-content:center; padding:18px; background:rgba(15,23,42,.56); }
  .cashflow-detail-modal { width:min(100%,420px); max-height:85vh; overflow:auto; padding:20px; border:1px solid #DCE5EF; border-radius:18px; background:#fff; box-shadow:0 22px 60px rgba(15,23,42,.24); }
  .cashflow-detail-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:18px; }
  .cashflow-detail-heading h3 { margin:4px 0 0; color:#173B65; font-size:18px; overflow-wrap:anywhere; }
  .cashflow-detail-close { display:grid; place-items:center; width:36px; height:36px; flex:0 0 36px; border:1px solid #DCE5EF; border-radius:10px; background:#F4F7FB; color:#173B65; }
  .cashflow-detail-amount { display:flex; flex-direction:column; gap:5px; padding:14px; margin-bottom:12px; border-radius:12px; background:#FDECEC; }
  .cashflow-detail-amount span { color:#8E3333; font-size:12px; font-weight:600; }
  .cashflow-detail-amount strong { color:#B42318; font-size:23px; overflow-wrap:anywhere; }
  .cashflow-detail-row { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; padding:11px 2px; border-bottom:1px solid #EDF1F6; font-size:13px; }
  .cashflow-detail-row span { color:#718096; }
  .cashflow-detail-row strong { color:#26384B; text-align:right; overflow-wrap:anywhere; }
  .cashflow-detail-actions { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:18px; }
  .cashflow-detail-actions button { min-height:43px; display:flex; align-items:center; justify-content:center; gap:7px; padding:9px; font-size:12px; }
  .cashflow-detail-actions .danger-btn { border:0; border-radius:9px; background:#B42318; color:#fff; font-weight:700; cursor:pointer; }
  @media(max-width:420px) { .cashflow-detail-modal { padding:16px; } .cashflow-detail-actions { grid-template-columns:1fr; } }

  /* Desain ringkas Arus Kas */
  .cashflow-redesign { display:flex; flex-direction:column; gap:16px; min-width:0; }
  .cashflow-filter-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  .cashflow-filter-row label { display:flex; flex-direction:column; gap:6px; min-width:0; color:var(--text); font-size:13px; font-weight:700; }
  .cashflow-filter-row .input-select { width:100%; min-width:0; }
  .cashflow-summary-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; min-width:0; }
  .cashflow-summary-card,.cashflow-category-card,.cashflow-activity { min-width:0; background:#fff; border:1px solid #DCE5EF; border-radius:16px; padding:16px; box-shadow:0 5px 18px rgba(16,42,67,.045); }
  .cashflow-summary-card { display:flex; flex-direction:column; gap:8px; }
  .cashflow-summary-card>span { display:flex; align-items:center; gap:7px; color:#52657A; font-size:13px; font-weight:700; }
  .cashflow-summary-card strong { color:#173B65; font-size:clamp(18px,2vw,25px); line-height:1.25; overflow-wrap:anywhere; }
  .cashflow-summary-card small { color:#7A8796; font-size:11px; }
  .cashflow-summary-card.incoming>span,.cashflow-transaction-amount.masuk { color:#16734A; }
  .cashflow-summary-card.outgoing>span,.cashflow-transaction-amount.keluar { color:#B42318; }
  .cashflow-summary-card.balance>span { color:#173B65; }
  .cashflow-section-heading { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; min-width:0; }
  .cashflow-section-heading h3 { margin:3px 0 0; color:#173B65; font-size:18px; }
  .cashflow-section-heading>small { color:#718096; white-space:nowrap; }
  .cashflow-category-row { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:11px 0; border-top:1px solid #EDF1F6; min-width:0; }
  .cashflow-category-row>span { display:flex; align-items:center; gap:9px; color:#40536A; font-size:14px; min-width:0; }
  .cashflow-category-row strong { color:#173B65; text-align:right; overflow-wrap:anywhere; }
  .category-dot { width:9px; height:9px; border-radius:50%; flex:0 0 9px; background:#2563A6; }
  .category-dot.clean { background:#2563A6; } .category-dot.kas { background:#0F766E; } .category-dot.other { background:#B7791F; }
  .cashflow-expense-details { border:1px solid #DCE5EF; border-radius:14px; background:#fff; overflow:hidden; }
  .cashflow-expense-details>summary { display:flex; align-items:center; gap:8px; padding:14px 16px; color:#173B65; font-weight:700; cursor:pointer; list-style:none; }
  .cashflow-expense-details>summary::-webkit-details-marker { display:none; }
  .cashflow-expense-details[open]>summary { border-bottom:1px solid #E5EAF1; }
  .cashflow-expense-details .expense-form { margin:0; border:0; box-shadow:none; border-radius:0; }
  .cashflow-form-actions { display:flex; gap:8px; flex-wrap:wrap; }
  .cashflow-activity { padding:16px; }
  .cashflow-transaction-list { display:flex; flex-direction:column; gap:9px; }
  .cashflow-transaction-card { display:flex; align-items:center; gap:11px; min-width:0; padding:12px; border:1px solid #E7EDF4; border-radius:13px; background:#fff; }
  .cashflow-transaction-icon { width:38px; height:38px; flex:0 0 38px; display:grid; place-items:center; border-radius:11px; }
  .cashflow-transaction-icon.masuk { background:#E7F6EE; color:#16734A; }
  .cashflow-transaction-icon.keluar { background:#FDECEC; color:#B42318; }
  .cashflow-transaction-main { display:flex; flex:1; flex-direction:column; gap:4px; min-width:0; }
  .cashflow-transaction-main strong { color:#26384B; font-size:14px; overflow-wrap:anywhere; }
  .cashflow-transaction-main span { color:#8792A0; font-size:12px; }
  .cashflow-transaction-amount { display:flex; flex-direction:column; align-items:flex-end; gap:5px; color:#16734A; font-size:13px; font-weight:800; text-align:right; overflow-wrap:anywhere; max-width:46%; }
  .cashflow-transaction-actions { display:flex; gap:5px; }
  .cashflow-transaction-actions button { display:grid; place-items:center; width:28px; height:28px; border:1px solid #DCE5EF; border-radius:8px; background:#F4F7FB; color:#173B65; }
  .cashflow-transaction-actions button:last-child { background:#FEECEC; color:#B42318; }
  .cashflow-empty { padding:24px 12px; text-align:center; color:#8792A0; border:1px dashed #DCE5EF; border-radius:12px; }
  @media(max-width:760px) {
    .cashflow-redesign { gap:11px !important; padding-left:0 !important; padding-right:0 !important; }
    .cashflow-filter-row { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
    .cashflow-filter-row label { font-size:12px; }
    .cashflow-summary-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
    .cashflow-summary-card { padding:12px 10px; border-radius:13px; gap:6px; }
    .cashflow-summary-card:last-child { grid-column:1 / -1; }
    .cashflow-summary-card>span { font-size:11px; }
    .cashflow-summary-card strong { font-size:18px; }
    .cashflow-summary-card small { font-size:10px; }
    .cashflow-category-card,.cashflow-activity { padding:12px; border-radius:13px; }
    .cashflow-section-heading h3 { font-size:16px; }
    .cashflow-category-row { padding:10px 0; }
    .cashflow-category-row>span { font-size:12px; }
    .cashflow-category-row strong { font-size:12px; }
    .cashflow-transaction-card { gap:8px; padding:10px 8px; }
    .cashflow-transaction-icon { width:32px; height:32px; flex-basis:32px; }
    .cashflow-transaction-main strong { font-size:12px; }
    .cashflow-transaction-main span { font-size:10px; }
    .cashflow-transaction-amount { font-size:11px; max-width:45%; }
  }

/* FIX MOBILE: filter bulan Rekap Bulanan tidak boleh bertumpuk/overflow */
.recap-page .recap-banner,
.recap-page .recap-actions,
.recap-page .recap-actions .recap-period-label,
.recap-page .recap-actions .recap-period-select {
  min-width: 0 !important;
  max-width: 100% !important;
  box-sizing: border-box !important;
}
.recap-page .recap-actions .recap-period-label {
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  gap: 6px !important;
  width: 100% !important;
  flex: 1 1 100% !important;
  margin: 0 !important;
}
.recap-page .recap-actions .recap-period-select {
  position: relative !important;
  display: block !important;
  width: 100% !important;
  flex: 1 1 auto !important;
  overflow: visible !important;
}
.recap-page .recap-actions .recap-period-select .themed-dropdown-trigger {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  min-height: 44px !important;
  box-sizing: border-box !important;
  margin: 0 !important;
}
.recap-page .recap-actions .recap-period-select .themed-dropdown-value {
  min-width: 0 !important;
  max-width: calc(100% - 28px) !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}
@media (max-width: 760px) {
  .recap-page .recap-banner {
    grid-template-columns: minmax(0, 1fr) !important;
    width: 100% !important;
    padding: 15px !important;
    gap: 12px !important;
  }
  .recap-page .recap-actions {
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
    flex-wrap: nowrap !important;
    gap: 9px !important;
    width: 100% !important;
  }
  .recap-page .recap-actions .recap-period-label,
  .recap-page .recap-actions .recap-period-select,
  .recap-page .recap-actions .recap-period-select .themed-dropdown-trigger,
  .recap-page .recap-actions > button {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    flex: 0 0 auto !important;
  }
  .recap-page .recap-actions > button {
    min-height: 43px !important;
  }
}


/* FIX FINAL FILTER BULAN: satu kontrol dropdown kustom saja */
.recap-page .recap-period-label,
.recap-page .recap-period-label::before,
.recap-page .recap-period-label::after {
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  content: none !important;
  appearance: none !important;
  -webkit-appearance: none !important;
}
.recap-page .recap-period-select {
  position: relative !important;
  display: block !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  appearance: none !important;
  -webkit-appearance: none !important;
}
.recap-page .recap-period-select::before,
.recap-page .recap-period-select::after,
.recap-page .recap-period-select .themed-dropdown-trigger::before,
.recap-page .recap-period-select .themed-dropdown-trigger::after {
  content: none !important;
  display: none !important;
}
.recap-page .recap-period-select select,
.recap-page .recap-period-select > select {
  display: none !important;
}
.recap-page .recap-period-select .themed-dropdown-trigger {
  position: relative !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  min-height: 46px !important;
  height: 46px !important;
  margin: 0 !important;
  padding: 0 13px !important;
  border: 1px solid #DCE5EF !important;
  border-radius: 10px !important;
  background: #FFFFFF !important;
  background-image: none !important;
  box-shadow: 0 1px 3px rgba(16,42,67,.05) !important;
  appearance: none !important;
  -webkit-appearance: none !important;
}
.recap-page .recap-period-select .themed-dropdown-trigger > svg {
  display: block !important;
  flex: 0 0 18px !important;
  width: 18px !important;
  height: 18px !important;
  margin: 0 !important;
}
.recap-page .recap-period-select .themed-dropdown-value {
  flex: 1 1 auto !important;
  min-width: 0 !important;
  max-width: calc(100% - 28px) !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}

/* Popup ekspor JPG HD: dialog internal aplikasi, bukan alert browser. */
.recap-export-notice-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(16,42,67,.56);
}
.recap-export-notice {
  width: min(100%, 390px);
  box-sizing: border-box;
  padding: 24px;
  border: 1px solid #DCE5EF;
  border-radius: 18px;
  background: #FFFFFF;
  box-shadow: 0 22px 60px rgba(16,42,67,.22);
  text-align: left;
}
.recap-export-notice-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 15px;
  border-radius: 14px;
}
.recap-export-notice-icon.success { color: #15803D; background: #DCFCE7; }
.recap-export-notice-icon.error { color: #B91C1C; background: #FEE2E2; }
.recap-export-notice h3 { margin: 5px 0 8px; color: #102A43; font-size: 19px; line-height: 1.3; }
.recap-export-notice p { margin: 0 0 21px; color: #64748B; font-size: 14px; line-height: 1.6; }
.recap-export-notice .primary-btn { width: 100%; min-height: 44px; justify-content: center; }
@media (max-width: 480px) {
  .recap-export-notice { padding: 21px 19px; border-radius: 17px; }
}


/* =========================================================
   FINAL FIX REKAP MOBILE:
   - Pembungkus filter bukan label kontrol bawaan.
   - Hanya satu bingkai dan satu ikon panah pada dropdown custom.
   - Dialog ekspor memakai tampilan aplikasi Navy + Putih.
   ========================================================= */
.recap-page .recap-banner .recap-actions {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) !important;
  align-items: stretch !important;
  gap: 10px !important;
  width: 100% !important;
  min-width: 0 !important;
}
.recap-page .recap-banner .recap-period-label {
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
  gap: 7px !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  min-height: 0 !important;
  height: auto !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  color: #DBEAFE !important;
  font: 600 13px/1.35 Inter, sans-serif !important;
  appearance: none !important;
  -webkit-appearance: none !important;
}
.recap-page .recap-period-label::before,
.recap-page .recap-period-label::after,
.recap-page .recap-period-title::before,
.recap-page .recap-period-title::after,
.recap-page .recap-period-select::before,
.recap-page .recap-period-select::after,
.recap-page .recap-period-select .themed-dropdown-trigger::before,
.recap-page .recap-period-select .themed-dropdown-trigger::after {
  content: none !important;
  display: none !important;
}
.recap-page .recap-period-title {
  display: block !important;
  width: auto !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  color: #DBEAFE !important;
  font: 600 13px/1.35 Inter, sans-serif !important;
}
.recap-page .recap-period-select {
  position: relative !important;
  display: block !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  height: auto !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  overflow: visible !important;
}
.recap-page .recap-period-select .themed-dropdown-trigger {
  position: relative !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 10px !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  height: 46px !important;
  min-height: 46px !important;
  max-height: 46px !important;
  margin: 0 !important;
  padding: 0 13px !important;
  border: 1px solid #C9D8E8 !important;
  border-radius: 10px !important;
  background: #FFFFFF !important;
  background-image: none !important;
  box-shadow: 0 1px 3px rgba(16,42,67,.05) !important;
  color: #102A43 !important;
  font: 600 14px/1.25 Inter, sans-serif !important;
  appearance: none !important;
  -webkit-appearance: none !important;
}
.recap-page .recap-period-select .themed-dropdown-value {
  display: block !important;
  flex: 1 1 auto !important;
  min-width: 0 !important;
  max-width: calc(100% - 30px) !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}
.recap-page .recap-period-select .themed-dropdown-trigger > svg {
  display: block !important;
  flex: 0 0 18px !important;
  width: 18px !important;
  height: 18px !important;
  margin: 0 !important;
  color: #173B65 !important;
  transform: none;
}
.recap-page .recap-period-select.is-open .themed-dropdown-trigger > svg {
  transform: rotate(180deg) !important;
}
.recap-page .recap-actions > button {
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  min-height: 44px !important;
  justify-content: center !important;
  box-sizing: border-box !important;
}

/* Dialog ekspor JPG HD: gaya dialog aplikasi, bukan dialog alamat situs. */
.recap-export-notice-backdrop {
  z-index: 100120 !important;
  padding: max(14px, env(safe-area-inset-top)) 12px max(14px, env(safe-area-inset-bottom)) !important;
  background: rgba(10, 27, 46, .62) !important;
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
}
.recap-export-notice {
  width: min(100%, 410px) !important;
  padding: 0 22px 22px !important;
  overflow-x: hidden !important;
  overflow-y: auto !important;
  overscroll-behavior: contain !important;
  -webkit-overflow-scrolling: touch !important;
  border: 1px solid #DCE5EF !important;
  border-radius: 20px !important;
  background: #FFFFFF !important;
  box-shadow: 0 24px 65px rgba(7, 25, 45, .28) !important;
}
.recap-export-notice::before {
  content: "KAS WARGA";
  display: block;
  margin: 0 -22px 20px;
  padding: 17px 22px;
  background: linear-gradient(120deg, #102A43, #173B65 68%, #2563A6);
  color: #FFFFFF;
  font: 700 12px/1.3 Inter, sans-serif;
  letter-spacing: .07em;
}
.recap-export-notice-icon {
  width: 54px !important;
  height: 54px !important;
  margin: 0 0 12px !important;
  border-radius: 16px !important;
}
.recap-export-notice h3 {
  margin: 5px 0 8px !important;
  color: #102A43 !important;
  font-size: 19px !important;
  font-weight: 800 !important;
}
.recap-export-notice p {
  margin: 0 0 20px !important;
  color: #64748B !important;
  font-size: 14px !important;
  line-height: 1.6 !important;
}
.recap-export-notice .primary-btn {
  min-height: 46px !important;
  border-radius: 11px !important;
  background: #173B65 !important;
  border-color: #173B65 !important;
  font-size: 14px !important;
  font-weight: 700 !important;
}
@media screen and (max-width: 760px) {
  .recap-export-notice-backdrop {
    padding: max(12px, env(safe-area-inset-top)) 10px max(12px, env(safe-area-inset-bottom)) !important;
  }
  .recap-page .recap-banner {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) !important;
    gap: 13px !important;
    width: 100% !important;
    min-width: 0 !important;
    padding: 17px !important;
    box-sizing: border-box !important;
  }
  .recap-page .recap-banner > div,
  .recap-page .recap-actions,
  .recap-page .recap-period-label,
  .recap-page .recap-period-select {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
  }
  .recap-page .recap-period-select .themed-dropdown-trigger {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    height: 46px !important;
    min-height: 46px !important;
    max-height: 46px !important;
  }
  .recap-export-notice {
    padding: 0 19px 19px !important;
    border-radius: 19px !important;
  }
  .recap-export-notice::before {
    margin: 0 -19px 18px;
    padding: 16px 19px;
  }
}


/* FINAL MOBILE ACTION LAYOUT:
   PDF dan JPG HD berdampingan, Excel tetap satu baris penuh. */
.recap-page .recap-banner .recap-actions {
  display: grid !important;
  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  align-items: stretch !important;
  gap: 8px !important;
  width: 100% !important;
  min-width: 0 !important;
}
.recap-page .recap-banner .recap-actions .recap-period-label {
  grid-column: 1 / -1 !important;
  width: 100% !important;
  min-width: 0 !important;
}
.recap-page .recap-banner .recap-actions > button:nth-of-type(1) {
  grid-column: 1 / -1 !important;
}
.recap-page .recap-banner .recap-actions > button:nth-of-type(2) {
  grid-column: 1 !important;
}
.recap-page .recap-banner .recap-actions > button:nth-of-type(3) {
  grid-column: 2 !important;
}
.recap-page .recap-banner .recap-actions > button {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  min-height: 43px !important;
  height: auto !important;
  box-sizing: border-box !important;
  padding: 9px 7px !important;
  white-space: normal !important;
  text-align: center !important;
  font-size: 12px !important;
  line-height: 1.2 !important;
}
.recap-page .recap-banner .recap-actions > button svg {
  flex: 0 0 16px !important;
  width: 16px !important;
  height: 16px !important;
}
@media screen and (max-width: 760px) {
  .recap-page .recap-banner .recap-actions {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
  }
  .recap-page .recap-banner .recap-actions .recap-period-label {
    grid-column: 1 / -1 !important;
  }
  .recap-page .recap-banner .recap-actions > button:nth-of-type(1) {
    grid-column: 1 / -1 !important;
  }
  .recap-page .recap-banner .recap-actions > button:nth-of-type(2) {
    grid-column: 1 !important;
  }
  .recap-page .recap-banner .recap-actions > button:nth-of-type(3) {
    grid-column: 2 !important;
  }
}


/* Tampilan filter status & blok yang dicetak (nilai aktif, bukan kontrol interaktif). */
.recap-print-filters { display:none !important; }

@media print {
  /* Kontrol periode dan tombol ekspor tidak ikut tercetak. */
  .app-shell .recap-page .recap-banner .recap-actions,
  .app-shell .recap-page .recap-banner .recap-actions * { display:none !important; }
  .app-shell .recap-page .recap-detail-head .recap-detail-toolbar { display:none !important; }

  .app-shell .recap-page .recap-print-filters {
    display:flex !important; align-items:center !important; justify-content:flex-end !important;
    flex-wrap:wrap !important; gap:6px !important; width:100% !important;
    margin:-1px 0 6px !important; padding:0 !important;
    color:#475569 !important; font-size:7.5pt !important; line-height:1.2 !important;
  }
  .app-shell .recap-page .recap-print-filters > span {
    display:inline-block !important; padding:3px 6px !important;
    border:1px solid #DCE5EF !important; border-radius:4px !important;
    background:#F8FAFC !important; color:#334155 !important; white-space:nowrap !important;
  }
  .app-shell .recap-page .recap-print-filters b { color:#173B65 !important; font-weight:700 !important; }

  /* PDF mengikuti ukuran dan susunan ringkas pada JPG HD. */
  .app-shell .recap-page .recap-banner {
    display:block !important; min-height:0 !important; height:auto !important;
    margin:0 0 8px !important; padding:10px 12px !important;
    border:1px solid #BFDBFE !important; border-radius:7px !important;
    background:#EFF6FF !important; color:#102A43 !important; box-shadow:none !important;
    break-inside:avoid !important; page-break-inside:avoid !important;
  }
  .app-shell .recap-page .recap-banner h2 {
    margin:2px 0 4px !important; color:#102A43 !important;
    font-size:17pt !important; line-height:1.2 !important;
  }
  .app-shell .recap-page .recap-banner p {
    margin:2px 0 0 !important; color:#475569 !important; font-size:8.5pt !important;
  }
  .app-shell .recap-page .recap-banner .eyebrow {
    color:#245789 !important; font-size:7pt !important; line-height:1.15 !important;
  }
  .app-shell .recap-page .recap-grid {
    display:grid !important; grid-template-columns:repeat(2,minmax(0,1fr)) !important;
    align-items:start !important; gap:7px !important; margin:7px 0 8px !important;
  }
  .app-shell .recap-page .recap-grid > .big-card {
    display:block !important; align-self:start !important;
    width:auto !important; min-width:0 !important; min-height:0 !important; height:auto !important;
    margin:0 !important; padding:7px 8px !important;
    border:1px solid #DCE5EF !important; border-radius:6px !important;
    background:#FFFFFF !important; color:#20352E !important; box-shadow:none !important;
    break-inside:avoid !important; page-break-inside:avoid !important;
  }
  .app-shell .recap-page .recap-grid > .big-card .eyebrow {
    display:block !important; margin:0 0 2px !important;
    color:#245789 !important; font-size:7pt !important; line-height:1.15 !important;
  }
  .app-shell .recap-page .recap-grid > .big-card strong {
    display:block !important; margin:1px 0 !important; color:#102A43 !important;
    font-size:13pt !important; line-height:1.12 !important;
  }
  .app-shell .recap-page .recap-grid > .big-card small {
    display:block !important; margin:0 !important; color:#52665D !important;
    font-size:7.5pt !important; line-height:1.15 !important;
  }
  .app-shell .recap-page .recap-grid .bar {
    height:4px !important; margin:3px 0 !important; background:#DBEAFE !important;
  }
  .app-shell .recap-page .recap-grid .bar i { background:#2563EB !important; }
  .app-shell .recap-page .recap-income-details {
    display:flex !important; flex-direction:column !important; gap:0 !important;
    margin:4px 0 0 !important; padding-top:4px !important;
    border-top:1px solid #E2E8F0 !important; line-height:1.15 !important;
  }
  .app-shell .recap-page .recap-income-details > div {
    display:flex !important; align-items:center !important; justify-content:space-between !important;
    gap:8px !important; min-height:0 !important; padding:2px 0 !important;
    line-height:1.15 !important; font-size:7.2pt !important;
  }
  .app-shell .recap-page .recap-income-details span,
  .app-shell .recap-page .recap-income-details b {
    color:#52665D !important; font-size:7.2pt !important; line-height:1.15 !important;
  }
  .app-shell .recap-page .recap-income-details b {
    color:#173B65 !important; font-weight:700 !important; white-space:nowrap !important;
  }
  .app-shell .recap-page .recap-detail-head {
    display:flex !important; justify-content:space-between !important; align-items:flex-end !important;
    gap:8px !important; margin:7px 0 4px !important; padding-bottom:4px !important;
    border-bottom:1px solid #DCE5EF !important;
  }
  .app-shell .recap-page .recap-detail-head h2 {
    margin:1px 0 2px !important; color:#102A43 !important;
    font-size:10.5pt !important; line-height:1.2 !important;
  }
  .app-shell .recap-page .recap-detail-head .eyebrow {
    color:#245789 !important; font-size:7pt !important; line-height:1.1 !important;
  }
  .app-shell .recap-page .recap-payment-card {
    display:block !important; width:100% !important; min-width:0 !important; max-width:100% !important;
    margin:0 !important; padding:0 !important; overflow:visible !important;
    border:1px solid #DCE5EF !important; border-radius:6px !important;
    background:#FFFFFF !important; box-shadow:none !important;
  }
  .app-shell .recap-page .recap-payment-table {
    display:table !important; width:100% !important; min-width:0 !important; max-width:100% !important;
    margin:0 !important; border-collapse:collapse !important; table-layout:fixed !important;
    font-size:7pt !important;
  }
  .app-shell .recap-page .recap-payment-table th,
  .app-shell .recap-page .recap-payment-table td {
    padding:4px !important; line-height:1.2 !important; white-space:normal !important;
    overflow-wrap:anywhere !important; vertical-align:top !important; border-bottom:1px solid #E2EAE5 !important;
  }
  .app-shell .recap-page .recap-payment-table th {
    color:#475569 !important; background:#F1F5F9 !important;
    font-size:6.5pt !important; font-weight:700 !important;
  }
  .app-shell .recap-page .recap-payment-table .status-paid,
  .app-shell .recap-page .recap-payment-table .status-unpaid,
  .app-shell .recap-page .recap-payment-table .block-tag {
    display:inline-block !important; padding:2px 4px !important; border-radius:4px !important;
    font-size:6.5pt !important; white-space:nowrap !important;
  }
}


        .community-report-identity { display:block; margin-top:4px; color:#DBEAFE; font-size:11px; line-height:1.35; }
        .report-community-location { margin:3px 0 0; color:#52677F; font-size:9pt; line-height:1.35; }
        .community-location-label { display:block; max-width:220px; margin-top:2px; color:#93A9C1 !important; font-size:10px !important; line-height:1.3 !important; }
        .identity-settings {
          display:flex; flex-direction:column; gap:16px; margin:0 0 18px; padding:20px;
          background:#FFFFFF; border:1px solid #DCE5EF; border-radius:14px;
          box-shadow:0 5px 18px rgba(16,42,67,.045);
        }
        .identity-settings-heading h3 { margin:4px 0 5px; color:#102A43; font-size:18px; }
        .identity-settings-heading p { margin:0; color:#64748B; font-size:13px; line-height:1.5; }
        .identity-settings-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
        .identity-settings-grid label { display:flex; flex-direction:column; gap:6px; color:#334155; font-size:13px; font-weight:600; min-width:0; }
        .identity-settings-grid input { width:100%; min-width:0; min-height:43px; box-sizing:border-box; padding:10px 12px; border:1px solid #DCE5EF; border-radius:9px; background:#fff; color:#1F2937; font:inherit; }
        .identity-settings-grid .identity-wide { grid-column:1 / -1; }
        .identity-preview { display:flex; flex-direction:column; gap:4px; padding:14px 16px; border:1px solid #BFDBFE; border-radius:11px; background:#EFF6FF; }
        .identity-preview .eyebrow { color:#64748B !important; font-size:10px; letter-spacing:.08em; }
        .identity-preview strong { color:#173B65; font-size:18px; letter-spacing:.03em; }
        .identity-preview b { color:#173B65; font-size:15px; }
        .identity-preview small { color:#52677F; font-size:12px; line-height:1.4; }
        .identity-save-btn { align-self:flex-start; min-height:43px; }
        .resident-print-title { display:none; }
        @media print {
          .resident-print-title {
            display:block !important;
            margin:0 0 12px !important;
            padding:0 0 7px !important;
            border-bottom:2px solid #173B65 !important;
            color:#102A43 !important;
            font:700 17pt/1.2 Arial, sans-serif !important;
          }
          .content.narrow .section-head:after { content:none !important; display:none !important; }
        }
        @media(max-width:600px) {
          .identity-settings { padding:15px; gap:13px; }
          .identity-settings-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
          .identity-settings-grid .identity-wide { grid-column:1 / -1; }
          .identity-save-btn { width:100%; justify-content:center; }
        }


        @media print {
          .recap-page .community-report-identity {
            display:block !important;
            margin:4px 0 0 !important;
            color:#244563 !important;
            font-size:8pt !important;
            font-weight:700 !important;
            line-height:1.3 !important;
          }
          .report-page .report-kicker,
          .public-summary .public-heading p,
          .public-summary .public-footer span:first-child {
            color:#244563 !important;
            font-weight:700 !important;
          }
          .report-page .report-community-location {
            color:#52677F !important;
            font-size:8.5pt !important;
          }
        }



        /* =========================================================
           PENYEGARAN HEADER GEOMETRIS + NAVBAR MOBILE NON-MELAYANG
           Hanya mengubah presentasi; struktur menu dan fungsi tetap.
           ========================================================= */
        .topbar.apphead {
          position: relative !important;
          isolation: isolate;
          overflow: hidden;
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          min-height: 88px;
          padding: 17px 22px !important;
          margin: 0 0 24px !important;
          border: 1px solid #DCEAF8 !important;
          border-radius: 17px !important;
          background-color: #F3F8FF !important;
          background-image: linear-gradient(112deg, #FFFFFF 0%, #F3F8FF 52%, #E7F1FD 100%) !important;
          box-shadow: 0 5px 18px rgba(16,42,67,.055) !important;
        }
        .topbar.apphead::after {
          content: "";
          position: absolute;
          z-index: 0;
          pointer-events: none;
          top: -28%;
          right: -3%;
          width: 48%;
          height: 160%;
          opacity: .9;
          background:
            linear-gradient(135deg, transparent 0 28%, rgba(191,219,254,.42) 28% 49%, transparent 49% 100%),
            linear-gradient(45deg, transparent 0 49%, rgba(147,197,253,.25) 49% 70%, transparent 70% 100%),
            linear-gradient(135deg, transparent 0 72%, rgba(37,99,235,.075) 72% 100%);
          clip-path: polygon(20% 0, 100% 0, 100% 100%, 0 100%);
        }
        .topbar.apphead > * {
          position: relative;
          z-index: 1;
        }
        .topbar.apphead > div {
          padding-left: 15px !important;
        }
        .topbar.apphead .eyebrow {
          color: #526F91 !important;
          letter-spacing: .08em;
        }
        .topbar.apphead h1 {
          color: #102A43 !important;
          margin-top: 6px !important;
          line-height: 1.22 !important;
          text-shadow: none !important;
        }

        @media screen and (max-width: 800px) {
          /* Ruang konten cukup untuk navbar bawah yang menempel di tepi layar */
          .app-shell {
            padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px)) !important;
          }
          /* Gaya dan animasi navbar mobile dikelola terpusat di src/styles.css. */
          .main {
            padding-bottom: 20px !important;
          }
          .topbar.apphead {
            /* Header mobile memenuhi lebar layar, mulai tepat di bawah status bar */
            width: calc(100% + 28px) !important;
            min-height: 92px !important;
            margin: -20px -14px 20px !important;
            padding: 18px 18px 16px !important;
            border: 0 !important;
            border-bottom: 1px solid rgba(219,234,254,.30) !important;
            border-radius: 0 0 17px 17px !important;
            background-color: #174B7A !important;
            background-image: linear-gradient(116deg, #123B63 0%, #1C5689 48%, #347FB9 100%) !important;
            /* Bayangan gelap di batas atas memberi pemisah visual dari status bar Android */
            box-shadow: 0 -7px 18px rgba(0,0,0,.28), 0 9px 22px rgba(16,42,67,.22) !important;
          }
          .topbar.apphead::after {
            top: -22%;
            right: -5%;
            width: 62%;
            height: 170%;
            opacity: .95;
            background:
              linear-gradient(135deg, transparent 0 24%, rgba(191,219,254,.22) 24% 43%, transparent 43% 100%),
              linear-gradient(45deg, transparent 0 46%, rgba(147,197,253,.20) 46% 66%, transparent 66% 100%),
              linear-gradient(135deg, transparent 0 70%, rgba(219,234,254,.13) 70% 100%);
          }
          .topbar.apphead > div {
            padding-left: 12px !important;
          }
          .topbar.apphead .eyebrow {
            color: #DCEBFA !important;
            font-size: 10px !important;
            font-weight: 650 !important;
            text-shadow: 0 1px 3px rgba(5,24,43,.28) !important;
          }
          .topbar.apphead h1 {
            color: #FFFFFF !important;
            font-size: clamp(20px, 5.8vw, 25px) !important;
            line-height: 1.22 !important;
            margin-top: 5px !important;
            text-shadow: 0 2px 5px rgba(4,22,40,.36) !important;
          }
        }
        @media print {
          .topbar.apphead { display: none !important; }
          .mobile-floating-nav { display: none !important; }
          .app-shell { padding-bottom: 0 !important; }
        }
        
/* PDF: seluruh kertas putih, margin laporan tetap 10 mm di dalam halaman. */
@media print {
  html,
  body,
  #root,
  .app-shell,
  .main,
  .content,
  .recap-page {
    background: #FFFFFF !important;
    background-color: #FFFFFF !important;
    background-image: none !important;
    border: 0 !important;
    outline: 0 !important;
    box-shadow: none !important;
  }

  html,
  body,
  #root {
    margin: 0 !important;
    padding: 0 !important;
  }

  /*
   * @page kini tanpa margin luar. Jarak 10 mm dipindahkan ke dalam
   * .app-shell agar area margin kertas ikut putih, tanpa mengubah
   * posisi/ukuran isi laporan. box-decoration-break: clone menjaga
   * padding atas-bawah pada setiap halaman jika laporan lebih dari 1 halaman.
   */
  .app-shell {
    display: block !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;
    min-height: 0 !important;
    height: auto !important;
    margin: 0 !important;
    padding: 10mm !important;
    box-sizing: border-box !important;
    background: #FFFFFF !important;
    background-color: #FFFFFF !important;
    -webkit-box-decoration-break: clone !important;
    box-decoration-break: clone !important;
  }
}


        /* KAS WARGA — BLUE FINTECH VISUAL SYSTEM */
        :root {
          --emerald-forest: #0D3264;
          --emerald: #0878D1;
          --emerald-hover: #075BA8;
          --mint: #66D8F0;
          --page-bg: #EFF6FF;
          --surface: #FFFFFF;
          --border-soft: #D8E7F7;
          --text-main: #17365F;
          --text-muted: #6D83A2;
          --navy-deep: #102F60;
        }
        body, .app-shell, .main { background: #EFF6FF !important; color: #17365F !important; }
        .app-shell { background-image: radial-gradient(ellipse at 90% 0%, rgba(179,218,255,.34), transparent 34%) !important; }
        .sidebar { background: linear-gradient(180deg,#0D3264 0%,#124B85 100%) !important; border-color:#1D5489 !important; box-shadow:8px 0 28px rgba(16,47,96,.10) !important; }
        .brand strong,.brand small,.side-label,.sidebar .nav-item,.sidebar .profile,.sidebar .profile small { color:#EAF4FF !important; }
        .brand-mark { background:linear-gradient(145deg,#1386E8,#073D83) !important; color:#fff !important; border-radius:12px !important; box-shadow:0 7px 18px rgba(0,0,0,.18),inset 0 1px 0 #ffffff70 !important; }
        .sidebar .nav-item { border-radius:12px !important; transition:background .18s ease,color .18s ease,transform .18s ease !important; }
        .sidebar .nav-item:hover,.sidebar .nav-item.active { background:rgba(191,219,254,.16) !important; color:#fff !important; }
        .sidebar .nav-item.active { box-shadow:inset 3px 0 0 #67DDF2 !important; }
        .sidebar .nav-item.active svg,.brand-mark svg { color:#D8F6FF !important; }
        .main { min-width:0; }
        .topbar.apphead { position:relative !important; overflow:hidden; isolation:isolate; padding:20px 23px !important; margin:0 0 22px !important; border:1px solid #D9EAFE !important; border-radius:22px !important; background:linear-gradient(112deg,#E5F3FF 0%,#F8FBFF 58%,#D9ECFF 100%) !important; box-shadow:0 9px 26px rgba(39,105,171,.07) !important; }
        .topbar.apphead:after { content:"";position:absolute;z-index:-1;width:210px;height:210px;right:-65px;top:-120px;border-radius:50%;background:radial-gradient(circle,#9CCFFF80,transparent 68%); }
        .topbar.apphead .eyebrow { color:#5D7DA4 !important; }
        .topbar.apphead h1,.topbar h1 { color:#102F60 !important; font-weight:850 !important; letter-spacing:-.045em !important; }
        .mobile-menu-toggle { border-color:#C9DDF3 !important; background:#FFFFFFD9 !important; color:#145A9D !important; border-radius:12px !important; }
        .hero-card { position:relative; overflow:hidden; border:1px solid rgba(255,255,255,.45) !important; border-radius:23px !important; background:linear-gradient(118deg,#087BD4 0%,#0753A2 58%,#0D3675 100%) !important; box-shadow:0 16px 34px rgba(13,77,145,.18) !important; }
        .hero-card:after { content:"";position:absolute;pointer-events:none;right:-55px;top:-90px;width:250px;height:250px;border-radius:50%;border:1px solid rgba(255,255,255,.13);box-shadow:0 0 0 22px rgba(255,255,255,.035),0 0 0 48px rgba(255,255,255,.025); }
        .hero-card .eyebrow.light,.hero-card .hero-note { color:#D9EEFF !important; }
        .hero-card .sun { background:rgba(191,219,254,.25) !important; }
        .hero-card .h1 { background:rgba(7,25,45,.24) !important; }
        .hero-card .h2 { background:rgba(147,197,253,.25) !important; }
        .stat-card,.table-card,.form-card,.recap-grid>div,.backup-card,.balance-settings,.reset-card,.public-kpi,.public-breakdown,.report-paper,.home-shortcut,.section-card { border:1px solid #DCEAF8 !important; border-radius:17px !important; background:#FFFFFF !important; box-shadow:0 7px 22px rgba(28,83,137,.055) !important; }
        .stat-card { transition:transform .2s ease,box-shadow .2s ease !important; }
        .stat-card:hover { transform:translateY(-2px);box-shadow:0 12px 26px rgba(28,83,137,.09) !important; }
        .stat-card strong,.hero-number { letter-spacing:-.04em !important; }
        .section-head h2,.form-intro h2,.report-toolbar h2,.public-heading h2 { color:#123765 !important; font-weight:800 !important; letter-spacing:-.035em !important; }
        .eyebrow { color:#6682A5 !important; }
        input,select,textarea,.month-pill,.search,.input-money { border-color:#D4E4F5 !important; background:#FBFDFF !important; color:#17365F !important; border-radius:11px !important; }
        input:focus,select:focus,textarea:focus { border-color:#4A9DE4 !important; box-shadow:0 0 0 3px rgba(74,157,228,.14) !important; }
        .primary-btn { background:linear-gradient(105deg,#087BD4,#07529B) !important; border-color:#075BA8 !important; color:#fff !important; border-radius:11px !important; box-shadow:0 6px 15px rgba(7,91,168,.16); }
        .primary-btn:hover { filter:brightness(1.06); }
        .outline-light,.cancel-btn,.icon-btn { border-radius:10px !important; }
        .home-shortcut { border-radius:16px !important; color:#174477 !important; }
        .home-shortcut-icon { background:#E5F3FF !important; color:#0878D1 !important; border-radius:13px !important; }
        .mobile-more-panel { border:1px solid #D5E6F8 !important; border-radius:21px !important; background:rgba(255,255,255,.97) !important; box-shadow:0 18px 48px rgba(12,47,88,.20) !important; }
        .mobile-more-grid>button { border-color:#DCEAF8 !important; background:#F5FAFF !important; color:#174477 !important; }
        .mobile-more-grid>button svg { color:#0878D1 !important; }
        .mobile-more-grid>button.active { border-color:#80B9EB !important; background:#E7F3FF !important; color:#0D4E8E !important; }
        .connection-status { border-color:#D5E6F8 !important; color:#41658D !important; }
        @media(max-width:800px) {
          .main { padding:15px 13px 24px !important; }
          .topbar.apphead { margin:0 0 17px !important; padding:16px 15px !important; border-radius:18px !important; }
          .topbar.apphead h1 { font-size:clamp(20px,5.7vw,25px) !important; }
          .hero-card { border-radius:20px !important; }
          .stat-card,.table-card,.form-card,.public-kpi,.public-breakdown,.report-paper { border-radius:15px !important; }
        }
        /* AppHeader refinement: clear text / illustration zones, balanced mobile proportions */
        .topbar.apphead { position:relative !important; isolation:isolate !important; overflow:hidden !important; display:flex !important; align-items:center !important; min-height:108px !important; height:108px !important; padding:13px 70px 13px 22px !important; border:1px solid rgba(125,211,252,.42) !important; border-radius:22px !important; background:linear-gradient(112deg,#063B78 0%,#075DB4 50%,#0B8BD2 100%) !important; box-shadow:0 12px 28px rgba(5,67,132,.20),inset 0 1px 0 rgba(255,255,255,.18) !important; }
        .topbar.apphead::before { content:"" !important; position:absolute !important; z-index:0 !important; inset:0 !important; border-radius:inherit !important; background:radial-gradient(ellipse at 84% 18%,rgba(125,226,255,.24),transparent 38%),linear-gradient(132deg,transparent 0 38%,rgba(147,220,255,.10) 38.2%,transparent 38.8% 61%,rgba(255,255,255,.06) 61.2%,transparent 62%) !important; pointer-events:none !important; }
        .topbar.apphead::after { content:"" !important; position:absolute !important; z-index:0 !important; width:170px !important; height:170px !important; right:18% !important; top:-128px !important; border:1px solid rgba(190,237,255,.20) !important; border-radius:38px !important; transform:rotate(35deg) !important; box-shadow:0 0 0 22px rgba(190,237,255,.03),0 0 0 46px rgba(190,237,255,.02) !important; pointer-events:none !important; }
        .topbar.apphead .apphead-copy { position:relative !important; z-index:3 !important; display:flex !important; flex:0 1 59% !important; width:59% !important; max-width:59% !important; min-width:0 !important; padding:0 !important; margin:0 !important; }
        .topbar.apphead .apphead-copy .eyebrow { display:block !important; width:100% !important; margin:0 0 6px !important; color:#D5EEFF !important; font-size:9px !important; line-height:1.2 !important; letter-spacing:.055em !important; font-weight:800 !important; white-space:nowrap !important; text-shadow:0 1px 5px rgba(0,25,66,.22) !important; }
        .topbar.apphead .apphead-copy h1 { display:flex !important; flex-direction:column !important; align-items:flex-start !important; gap:2px !important; margin:0 !important; max-width:100% !important; color:#FFFFFF !important; font-size:clamp(19px,5vw,23px) !important; line-height:1.08 !important; font-weight:850 !important; letter-spacing:-.04em !important; overflow-wrap:anywhere !important; text-shadow:0 2px 10px rgba(0,30,75,.2) !important; }
        .apphead-greeting { display:block !important; color:#EAF7FF !important; font-size:.76em !important; font-weight:700 !important; letter-spacing:-.025em !important; }
        .apphead-username { display:block !important; max-width:100% !important; color:#FFFFFF !important; font-size:1em !important; font-weight:900 !important; line-height:1.08 !important; overflow-wrap:anywhere !important; }
        .apphead-landscape { position:absolute !important; z-index:2 !important; right:62px !important; bottom:0 !important; width:33% !important; max-width:260px !important; height:72% !important; pointer-events:none !important; opacity:.92 !important; filter:drop-shadow(0 2px 5px rgba(0,35,85,.14)) !important; }
        .apphead-landscape svg { display:block !important; width:100% !important; height:100% !important; }
        .apphead-logout { position:absolute !important; z-index:5 !important; top:13px !important; right:15px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; width:38px !important; height:38px !important; padding:0 !important; border:1px solid rgba(254,202,202,.95) !important; border-radius:13px !important; color:#DC2626 !important; background:rgba(255,255,255,.98) !important; box-shadow:0 6px 17px rgba(0,28,75,.20) !important; cursor:pointer !important; transition:transform .18s ease,background .18s ease,box-shadow .18s ease !important; }
        .apphead-logout:hover { background:#FFF1F2 !important; transform:translateY(-1px); box-shadow:0 8px 18px rgba(0,28,75,.23) !important; }
        .apphead-logout:active { transform:scale(.94); }
        @media(max-width:800px) {
          .topbar.apphead { min-height:104px !important; height:104px !important; padding:11px 66px 11px 17px !important; margin-top:-20px !important; margin-bottom:13px !important; border-radius:0 0 20px 20px !important; }
          .topbar.apphead .mobile-menu-toggle { display:none !important; }
          .topbar.apphead .apphead-copy { flex-basis:58% !important; width:58% !important; max-width:58% !important; }
          .topbar.apphead .apphead-copy .eyebrow { font-size:8.5px !important; margin-bottom:5px !important; letter-spacing:.04em !important; }
          .topbar.apphead .apphead-copy h1 { font-size:clamp(18px,4.9vw,21px) !important; line-height:1.08 !important; }
          .apphead-landscape { right:57px !important; width:34% !important; height:70% !important; opacity:.90 !important; }
          .apphead-logout { top:11px !important; right:13px !important; width:37px !important; height:37px !important; border-radius:12px !important; }
        }
        @media(max-width:380px) {
          .topbar.apphead { min-height:98px !important; height:98px !important; padding-left:14px !important; padding-right:62px !important; }
          .topbar.apphead .apphead-copy { flex-basis:59% !important; width:59% !important; max-width:59% !important; }
          .topbar.apphead .apphead-copy .eyebrow { font-size:8px !important; letter-spacing:.02em !important; }
          .topbar.apphead .apphead-copy h1 { font-size:18px !important; }
          .apphead-landscape { right:53px !important; width:33% !important; height:68% !important; }
          .apphead-logout { right:11px !important; }
        }
        @media(prefers-reduced-motion:reduce) { .stat-card,.sidebar .nav-item,.apphead-logout { transition:none !important; } }

        /* FINAL FIX: center the entire AppHeader within the viewport on every screen */
        .topbar.apphead {
          box-sizing: border-box !important;
          width: calc(100% - 28px) !important;
          max-width: 1180px !important;
          margin-left: auto !important;
          margin-right: auto !important;
        }
        @media (max-width: 800px) {
          .topbar.apphead {
            width: calc(100% - 28px) !important;
            margin-left: 14px !important;
            margin-right: 14px !important;
            padding-left: 18px !important;
            padding-right: 62px !important;
            border-radius: 0 0 20px 20px !important;
          }
          .topbar.apphead .apphead-copy {
            margin-left: 0 !important;
            transform: none !important;
          }
        }
        @media (max-width: 380px) {
          .topbar.apphead {
            width: calc(100% - 20px) !important;
            margin-left: 10px !important;
            margin-right: 10px !important;
            padding-left: 15px !important;
            padding-right: 58px !important;
          }
        }

        /* FINAL MOBILE WIDTH FIX: fill the available app content width */
        .topbar.apphead {
          box-sizing: border-box !important;
          display: flex !important;
          width: 100% !important;
          max-width: none !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
          transform: none !important;
        }
        @media (max-width: 800px) {
          .topbar.apphead {
            width: 100% !important;
            max-width: none !important;
            margin: 0 0 15px 0 !important;
            padding: 12px 72px 12px 22px !important;
          }
          .topbar.apphead .apphead-copy {
            margin: 0 !important;
            transform: none !important;
          }
          .topbar.apphead .apphead-logout {
            right: 20px !important;
          }
        }
        @media (max-width: 380px) {
          .topbar.apphead {
            padding-left: 18px !important;
            padding-right: 66px !important;
          }
          .topbar.apphead .apphead-logout {
            right: 17px !important;
          }
        }


        /* FINAL V4: near edge-to-edge header, compact height, safe inner content */
        .topbar.apphead {
          box-sizing: border-box !important;
          width: calc(100vw - 16px) !important;
          max-width: none !important;
          margin-left: calc(50% - 50vw + 8px) !important;
          margin-right: 0 !important;
          min-height: 92px !important;
          height: 92px !important;
          padding: 9px 76px 9px 24px !important;
          border-radius: 0 0 22px 22px !important;
        }
        .topbar.apphead .apphead-copy {
          flex: 0 1 58% !important;
          width: 58% !important;
          max-width: 58% !important;
          min-width: 0 !important;
          margin: 0 !important;
          transform: none !important;
        }
        .topbar.apphead .apphead-copy .eyebrow {
          font-size: 8.5px !important;
          line-height: 1.2 !important;
          margin-bottom: 4px !important;
        }
        .topbar.apphead .apphead-copy h1 {
          font-size: clamp(18px, 4.8vw, 21px) !important;
          line-height: 1.08 !important;
          margin: 0 !important;
        }
        .topbar.apphead .apphead-landscape {
          right: 70px !important;
          width: 34% !important;
          height: 68% !important;
        }
        .topbar.apphead .apphead-logout {
          top: 10px !important;
          right: 16px !important;
          width: 38px !important;
          height: 38px !important;
        }
        @media (max-width: 380px) {
          .topbar.apphead {
            width: calc(100vw - 12px) !important;
            margin-left: calc(50% - 50vw + 6px) !important;
            min-height: 88px !important;
            height: 88px !important;
            padding: 8px 68px 8px 19px !important;
          }
          .topbar.apphead .apphead-copy { flex-basis: 60% !important; width: 60% !important; max-width: 60% !important; }
          .topbar.apphead .apphead-copy .eyebrow { font-size: 8px !important; }
          .topbar.apphead .apphead-copy h1 { font-size: 18px !important; }
          .topbar.apphead .apphead-landscape { right: 61px !important; width: 33% !important; height: 65% !important; }
          .topbar.apphead .apphead-logout { top: 9px !important; right: 12px !important; width: 36px !important; height: 36px !important; }
        }


        /* APPHEADER FINAL - mengikuti ilustrasi acuan */
        .topbar.apphead {
          position: relative !important;
          isolation: isolate !important;
          overflow: hidden !important;
          background-image:
            radial-gradient(ellipse at 88% 12%, rgba(91,203,255,.25), transparent 40%),
            linear-gradient(112deg, #07519A 0%, #0872C5 55%, #1198D8 100%) !important;
        }
        /* Hilangkan bidang/garis vertikal tengah; ornamen lembut tetap dari ::before */
        .topbar.apphead::after {
          content: none !important;
          display: none !important;
          border: 0 !important;
          box-shadow: none !important;
        }
        .topbar.apphead .apphead-copy {
          z-index: 4 !important;
          margin-left: 10px !important;
          flex-basis: 61% !important;
          width: 61% !important;
          max-width: 61% !important;
        }
        .topbar.apphead .apphead-copy .eyebrow {
          color: #DDF4FF !important;
          -webkit-text-fill-color: #DDF4FF !important;
          text-shadow: 0 1px 3px rgba(0,31,76,.32) !important;
          opacity: 1 !important;
        }
        .topbar.apphead .apphead-copy h1,
        .topbar.apphead .apphead-greeting,
        .topbar.apphead .apphead-username {
          color: #FFFFFF !important;
          -webkit-text-fill-color: #FFFFFF !important;
          text-shadow: 0 2px 5px rgba(0,31,76,.28) !important;
          opacity: 1 !important;
        }
        .topbar.apphead .apphead-greeting { font-weight: 760 !important; }
        .topbar.apphead .apphead-username { font-weight: 900 !important; }
        .topbar.apphead .apphead-landscape {
          z-index: 2 !important;
          right: 0 !important;
          bottom: 0 !important;
          width: 56% !important;
          max-width: 420px !important;
          height: 100% !important;
          opacity: .92 !important;
          filter: none !important;
          pointer-events: none !important;
        }
        .topbar.apphead .apphead-landscape svg {
          width: 100% !important;
          height: 100% !important;
          display: block !important;
        }
        .topbar.apphead .apphead-logout {
          z-index: 6 !important;
          right: 24px !important;
          top: 14px !important;
        }
        @media (max-width: 800px) {
          .topbar.apphead {
            padding-left: 22px !important;
            padding-right: 74px !important;
          }
          .topbar.apphead .apphead-copy {
            margin-left: 10px !important;
            flex-basis: 62% !important;
            width: 62% !important;
            max-width: 62% !important;
          }
          .topbar.apphead .apphead-landscape {
            right: 0 !important;
            width: 57% !important;
            height: 100% !important;
            opacity: .90 !important;
          }
          .topbar.apphead .apphead-logout {
            right: 22px !important;
            top: 12px !important;
          }
        }
        @media (max-width: 380px) {
          .topbar.apphead { padding-left: 19px !important; padding-right: 68px !important; }
          .topbar.apphead .apphead-copy { margin-left: 9px !important; flex-basis: 64% !important; width: 64% !important; max-width: 64% !important; }
          .topbar.apphead .apphead-landscape { width: 58% !important; height: 100% !important; }
          .topbar.apphead .apphead-logout { right: 19px !important; }
        }
        
/* ==========================================
   APPHEADER FINAL V5
   FULL WIDTH + STATUS BAR FLUSH
   ========================================== */

@media screen and (max-width: 800px) {

  /* Hilangkan jarak atas dan pertahankan
     padding konten normal di bawah header */
  .main {
    padding: 0 13px 24px !important;
    margin-top: 0 !important;
    box-sizing: border-box !important;
  }

  /* Header memenuhi seluruh lebar layar */
  .topbar.apphead {
    position: relative !important;
    box-sizing: border-box !important;

    width: calc(100% + 26px) !important;
    max-width: none !important;

    margin-top: 0 !important;
    margin-left: -13px !important;
    margin-right: -13px !important;
    margin-bottom: 17px !important;

    /* Pertahankan ukuran dan proporsi desain */
    min-height: 92px !important;
    height: 92px !important;

    /* Ruang aman teks dan tombol */
    padding: 9px 76px 9px 24px !important;

    /* Bentuk header */
    border-radius: 0 0 22px 22px !important;

    /* Bayangan tipis di bawah status bar
       sekaligus bayangan lembut di bawah header */
    box-shadow:
      0 -3px 9px rgba(0, 0, 0, .20),
      0 9px 23px rgba(5, 45, 90, .18) !important;

    border-top: 0 !important;
    overflow: hidden !important;
    transform: none !important;
  }

  /* Posisi teks tetap aman dari tepi */
  .topbar.apphead .apphead-copy {
    margin: 0 !important;
    transform: none !important;
    padding-left: 0 !important;
    min-width: 0 !important;
  }

  /* Ilustrasi rumah tetap proporsional */
  .topbar.apphead .apphead-landscape {
    right: 13px !important;
    bottom: 0 !important;
    width: 34% !important;
    height: 100% !important;
    max-height: none !important;
    z-index: 2 !important;
    -webkit-mask-image: linear-gradient(
        to right,
        transparent 0%,
        rgba(173, 216, 230, 0.35) 5%,
        rgba(173, 216, 230, 0.80) 15%,
        #fff 30%
        #fff 100%
    ) !important;

    mask-image: linear-gradient(
        to right,
        transparent 0%,
        rgba(173, 216, 230, 0.35) 5%,
        rgba(173, 216, 230, 0.80) 15%,
        #fff 30%
        #fff 100%
    ) !important;
  }

  /* Tombol keluar tetap memiliki jarak aman */
  .topbar.apphead .apphead-logout {
    right: 16px !important;
    top: 10px !important;
    z-index: 5 !important;
  }

}

/* Penyesuaian layar HP kecil */
@media screen and (max-width: 380px) {

  .topbar.apphead {
    min-height: 88px !important;
    height: 88px !important;
    padding-left: 19px !important;
    padding-right: 68px !important;
  }

  .topbar.apphead .apphead-landscape {
    right: 20px !important;
    width: 33% !important;
  }

  .topbar.apphead .apphead-logout {
    right: 12px !important;
  }

}
/* AppHead tidak ikut tercetak saat ekspor PDF */
@media print {
  body main.main > header.topbar.apphead {
    display: none !important;
    visibility: hidden !important;
    height: 0 !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    overflow: hidden !important;
  }
}
@page {
  size: A4 portrait;
  margin: 0;
}

@media print {
  .app-shell {
    padding: 7mm !important;
    box-sizing: border-box !important;
    background: #FFFFFF !important;
  }
}

/* =====================================================
   FINAL FIX CETAK PDF KAS WARGA
   Hilangkan bingkai luar dan bidang biru laporan
   Margin 7 mm - A4 Portrait
   ===================================================== */

@media print {

  /* 1. Paksa seluruh halaman menjadi putih */
  html,
  body,
  #root {
    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;
    height: auto !important;
    min-height: 0 !important;

    margin: 0 !important;
    padding: 0 !important;

    background: #FFFFFF !important;
    background-color: #FFFFFF !important;
    background-image: none !important;

    border: none !important;
    outline: none !important;
    box-shadow: none !important;
  }

  /* 2. Hilangkan latar dan bingkai luar aplikasi */
  html body #root .app-shell {
    display: block !important;

    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;
    height: auto !important;
    min-height: 0 !important;

    margin: 0 !important;
    padding: 7mm !important;

    box-sizing: border-box !important;

    background: #FFFFFF !important;
    background-color: #FFFFFF !important;
    background-image: none !important;

    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    border-radius: 0 !important;

    filter: none !important;
  }

  /* 3. Area utama laporan */
  html body #root .main {
    display: block !important;

    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;

    margin: 0 !important;
    padding: 0 !important;

    background: #FFFFFF !important;
    background-image: none !important;

    border: none !important;
    outline: none !important;
    box-shadow: none !important;
  }

  /* 4. Pembungkus halaman rekap */
  html body #root .content.recap-page {
    display: block !important;

    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;

    margin: 0 !important;
    padding: 0 !important;

    box-sizing: border-box !important;

    background: #FFFFFF !important;
    background-color: #FFFFFF !important;
    background-image: none !important;

    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }

  /* 5. Hilangkan bingkai dan bidang pada judul rekap */
  html body #root .recap-page .recap-banner {
    background: #FFFFFF !important;
    background-color: #FFFFFF !important;
    background-image: none !important;

    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }

  /* 6. Hilangkan bingkai luar tabel pembayaran */
  html body #root .recap-page .recap-payment-card {
    background: #FFFFFF !important;

    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }

  /* 7. Hilangkan dekorasi pembungkus */
  .app-shell::before,
  .app-shell::after,
  .main::before,
  .main::after,
  .recap-page::before,
  .recap-page::after {
    content: none !important;
    display: none !important;
    background: none !important;
    border: none !important;
    box-shadow: none !important;
  }

  /* 8. Tabel tetap memenuhi lebar area laporan */
  html body #root .recap-page .recap-payment-table {
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    table-layout: fixed !important;
  }
}


        /* =====================================================
           FINAL FIX: APPHEAD STICKY DI MOBILE
           Harus diletakkan paling akhir karena style sebelumnya
           menetapkan .topbar.apphead position: relative !important.
           ===================================================== */
        @media screen and (max-width: 800px) {
          .app-shell,
          .main {
            overflow: visible !important;
          }

          .topbar.apphead {
            position: -webkit-sticky !important;
            position: sticky !important;
            top: 0 !important;
            z-index: 1050 !important;
            align-self: stretch !important;
            flex-shrink: 0 !important;
            margin-top: 0 !important;
            transform: none !important;
            box-shadow:
              0 7px 18px rgba(8, 40, 78, 0.13),
              0 1px 0 rgba(255, 255, 255, 0.16) inset !important;
          }
        }


        /* =====================================================
           PERBAIKAN FINAL REKAP LAPORAN MOBILE
           Baris 1: Filter bulan | Ekspor Excel
           Baris 2: Ekspor PDF   | Ekspor JPG HD
           Ditulis paling akhir di style internal App.jsx agar
           tidak ditimpa aturan layout lama.
           ===================================================== */
        @media screen and (max-width: 760px) {
          html body #root .app-shell .content.recap-page .recap-banner .recap-actions {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
            grid-template-rows: auto auto !important;
            grid-auto-flow: row !important;
            align-items: end !important;
            justify-items: stretch !important;
            column-gap: 9px !important;
            row-gap: 9px !important;
            width: 100% !important;
            min-width: 0 !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > .recap-period-label {
            grid-column: 1 !important;
            grid-row: 1 !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            justify-content: flex-end !important;
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            flex: none !important;
            align-self: end !important;
            margin: 0 !important;
            padding: 0 !important;
            box-sizing: border-box !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > .recap-period-label .recap-period-select {
            display: block !important;
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            height: 44px !important;
            min-height: 44px !important;
            margin: 0 !important;
            box-sizing: border-box !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > .recap-period-label .themed-dropdown-trigger {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            height: 44px !important;
            min-height: 44px !important;
            box-sizing: border-box !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > button:nth-of-type(1) {
            grid-column: 2 !important;
            grid-row: 1 !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > button:nth-of-type(2) {
            grid-column: 1 !important;
            grid-row: 2 !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > button:nth-of-type(3) {
            grid-column: 2 !important;
            grid-row: 2 !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > button {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            height: 44px !important;
            min-height: 44px !important;
            margin: 0 !important;
            padding: 0 6px !important;
            box-sizing: border-box !important;
            gap: 5px !important;
            font-size: clamp(10px, 2.8vw, 12px) !important;
            line-height: 1.15 !important;
            white-space: nowrap !important;
            text-align: center !important;
          }

          html body #root .app-shell .content.recap-page .recap-banner .recap-actions > button svg {
            width: 14px !important;
            height: 14px !important;
            flex: 0 0 14px !important;
          }
        }

        /* Bayangan hitam tipis di batas bawah AppHead sticky.
           Konten bergulir terlihat masuk ke belakang header. */
        @media screen and (max-width: 800px) {
          html body #root .app-shell .main .topbar.apphead {
            position: -webkit-sticky !important;
            position: sticky !important;
            top: 0 !important;
            z-index: 1050 !important;
            background-clip: padding-box !important;
            border-bottom: 1px solid rgba(0, 0, 0, 0.10) !important;
            box-shadow:
              0 4px 10px rgba(0, 0, 0, 0.22),
              0 1px 2px rgba(0, 0, 0, 0.12),
              0 1px 0 rgba(255, 255, 255, 0.14) inset !important;
          }
        }


/* =====================================================
   KAS WARGA — APPHEAD RIGHT-EDGE SILHOUETTE + SOFT GLASS LOGOUT
   Fokus tampilan mobile. Tidak mengubah struktur/aksi React.
   ===================================================== */

/* Tombol keluar menyatu dengan palet biru AppHead, tetap jelas sebagai tombol. */
html body #root .app-shell .main .topbar.apphead .apphead-logout {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 40px !important;
  height: 40px !important;
  min-width: 40px !important;
  min-height: 40px !important;
  padding: 0 !important;
  border: 1px solid rgba(216, 244, 255, .58) !important;
  border-radius: 14px !important;
  color: #F1FAFF !important;
  -webkit-text-fill-color: #F1FAFF !important;
  background: linear-gradient(
    145deg,
    rgba(232, 249, 255, .27) 0%,
    rgba(91, 181, 231, .19) 48%,
    rgba(5, 76, 145, .30) 100%
  ) !important;
  -webkit-backdrop-filter: blur(10px) saturate(145%) !important;
  backdrop-filter: blur(10px) saturate(145%) !important;
  box-shadow:
    0 6px 17px rgba(0, 31, 78, .22),
    0 1px 0 rgba(255, 255, 255, .24) inset,
    0 -1px 0 rgba(2, 49, 103, .10) inset !important;
  cursor: pointer !important;
  transition:
    transform .18s ease,
    border-color .18s ease,
    background .18s ease,
    box-shadow .18s ease !important;
}

html body #root .app-shell .main .topbar.apphead .apphead-logout svg {
  width: 19px !important;
  height: 19px !important;
  color: #F1FAFF !important;
  stroke: currentColor !important;
  filter: drop-shadow(0 1px 3px rgba(0, 35, 80, .26)) !important;
}

html body #root .app-shell .main .topbar.apphead .apphead-logout:hover {
  border-color: rgba(235, 250, 255, .82) !important;
  background: linear-gradient(
    145deg,
    rgba(242, 252, 255, .36) 0%,
    rgba(113, 203, 246, .25) 52%,
    rgba(7, 91, 164, .34) 100%
  ) !important;
  box-shadow:
    0 8px 20px rgba(0, 31, 78, .25),
    0 1px 0 rgba(255, 255, 255, .30) inset !important;
}

html body #root .app-shell .main .topbar.apphead .apphead-logout:active {
  transform: scale(.94) !important;
}

html body #root .app-shell .main .topbar.apphead .apphead-logout:focus-visible {
  outline: 2px solid rgba(225, 247, 255, .92) !important;
  outline-offset: 3px !important;
}

@media screen and (max-width: 800px) {
  /* Lebarkan lanskap dan dorong sedikit melewati tepi kanan.
     overflow:hidden pada AppHead memotong bagian yang melewati layar dengan rapi. */
  html body #root .app-shell .main .topbar.apphead .apphead-landscape {
    position: absolute !important;
    right: -10px !important;
    bottom: 0 !important;
    width: 63% !important;
    max-width: none !important;
    min-width: 0 !important;
    height: 100% !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    z-index: 2 !important;
    opacity: .94 !important;
    pointer-events: none !important;
    transform: none !important;
    /* Masking halus: sisi kiri memudar ke biru AppHead, sisi kanan tetap utuh. */
    -webkit-mask-image: linear-gradient(
      to right,
      transparent 0%,
      rgba(255, 255, 255, .20) 8%,
      rgba(255, 255, 255, .62) 20%,
      #fff 34%,
      #fff 100%
    ) !important;
    mask-image: linear-gradient(
      to right,
      transparent 0%,
      rgba(255, 255, 255, .20) 8%,
      rgba(255, 255, 255, .62) 20%,
      #fff 34%,
      #fff 100%
    ) !important;
  }

  html body #root .app-shell .main .topbar.apphead .apphead-landscape svg {
    display: block !important;
    width: 100% !important;
    height: 100% !important;
  }

  html body #root .app-shell .main .topbar.apphead .apphead-logout {
    top: 11px !important;
    right: 15px !important;
    z-index: 7 !important;
    width: 40px !important;
    height: 40px !important;
    min-width: 40px !important;
    min-height: 40px !important;
    border-radius: 14px !important;
  }
}

@media screen and (max-width: 380px) {
  html body #root .app-shell .main .topbar.apphead .apphead-landscape {
    right: -8px !important;
    width: 66% !important;
  }

  html body #root .app-shell .main .topbar.apphead .apphead-logout {
    top: 10px !important;
    right: 12px !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  html body #root .app-shell .main .topbar.apphead .apphead-logout {
    transition: none !important;
  }
}


  `}</style>
      {mobileMenuOpen && (
  <button
    type="button"
    className="mobile-menu-backdrop"
    aria-label="Tutup menu"
    onClick={() => setMobileMenuOpen(false)}
  />
)}
      <aside className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
        <div className="brand"><Logo /><div><strong>kas warga</strong><small>{communityIdentityLine}</small>{communityLocationLine && <small className="community-location-label">{communityLocationLine}</small>}</div></div>
        <div className="side-label">Menu utama</div>
        <nav>
          {[["overview", Home, "Ringkasan"], ["input", ReceiptText, "Input pembayaran"], ["cashflow", WalletCards, "Arus keuangan"], ["recap", CalendarDays, "Rekap bulanan"], ["report", FileText, "Laporan warga"], ["public", Users, "Ringkasan publik"], ["residents", Users, "Data warga"]].map(([id, Icon, label]) => (
            <button className={`nav-item ${active === id ? "active" : ""}`} key={id} onClick={() => { setActive(id); setSettingsOpen(false); setMobileMenuOpen(false); if (id === "input") { setPaymentPeriod(getPeriodeSekarang()); setBlock(""); setPaymentSubBlock(""); setResident(""); setClean(""); setKas(""); setOther(""); setEditingEntry(null); } }}><Icon size={18} />{label}{id === "input" && <span className="nav-dot" />}</button>
          ))}
        </nav>
        <div className="side-bottom"><button className={`nav-item ${settingsOpen ? "active" : ""}`} onClick={() => {setSettingsOpen(!settingsOpen);if (!settingsOpen) setActive("settings");setMobileMenuOpen(false);}}><Settings2 size={18} />Pengaturan</button><div className="profile"><span className="avatar">{(user?.user_metadata?.full_name || user?.email || "W").slice(0,2).toUpperCase()}</span><div><b>{namaPengguna}</b><small>{user?.email || "Akun terverifikasi"}</small></div></div></div>
      </aside>
      {mobileMoreOpen && (
        <>
          <button type="button" className="mobile-more-backdrop" aria-label="Tutup menu lainnya" onClick={() => setMobileMoreOpen(false)} />
          <section className="mobile-more-panel" aria-label="Menu lainnya">
            <div className="mobile-more-heading"><strong>Menu lainnya</strong><button type="button" aria-label="Tutup" onClick={() => setMobileMoreOpen(false)}><X size={19} /></button></div>
            <div className="mobile-more-grid">
              <button type="button" className={active === "report" ? "active" : ""} onClick={() => { setActive("report"); setSettingsOpen(false); setMobileMoreOpen(false); }}><FileText size={21}/><span>Laporan warga</span></button>
              <button type="button" className={active === "public" ? "active" : ""} onClick={() => { setActive("public"); setSettingsOpen(false); setMobileMoreOpen(false); }}><Globe2 size={21}/><span>Ringkasan publik</span></button>
              <button type="button" className={active === "residents" ? "active" : ""} onClick={() => { setActive("residents"); setSettingsOpen(false); setMobileMoreOpen(false); }}><Users size={21}/><span>Data warga</span></button>
              <button type="button" className={active === "settings" || settingsOpen ? "active" : ""} onClick={() => { setActive("settings"); setSettingsOpen(true); setMobileMoreOpen(false); }}><Settings2 size={21}/><span>Pengaturan</span></button>
            </div>
          </section>
        </>
      )}
      <nav
        className="mobile-floating-nav"
        aria-label="Navigasi utama mobile"
        data-active-index={active === "overview" ? 0 : active === "input" ? 1 : active === "cashflow" ? 2 : active === "recap" ? 3 : 4}
      >
        <span className="mobile-nav-indicator" aria-hidden="true" />
        <button type="button" className={active === "overview" && !mobileMoreOpen ? "active" : ""} onClick={() => { setActive("overview"); setSettingsOpen(false); setMobileMenuOpen(false); setMobileMoreOpen(false); }}>
          <Home size={20} /><span>Beranda</span>
        </button>
        <button type="button" className={active === "input" && !mobileMoreOpen ? "active" : ""} onClick={() => { setActive("input"); setSettingsOpen(false); setMobileMenuOpen(false); setMobileMoreOpen(false); setPaymentPeriod(getPeriodeSekarang()); setBlock(""); setPaymentSubBlock(""); setResident(""); setClean(""); setKas(""); setOther(""); setEditingEntry(null); }}>
          <ReceiptText size={20} /><span>Bayar</span>
        </button>
        <button type="button" className={active === "cashflow" && !mobileMoreOpen ? "active" : ""} onClick={() => { setActive("cashflow"); setSettingsOpen(false); setMobileMenuOpen(false); setMobileMoreOpen(false); }}>
          <WalletCards size={20} /><span>Arus kas</span>
        </button>
        <button type="button" className={active === "recap" && !mobileMoreOpen ? "active" : ""} onClick={() => { setActive("recap"); setSettingsOpen(false); setMobileMenuOpen(false); setMobileMoreOpen(false); }}>
          <CalendarDays size={20} /><span>Rekap</span>
        </button>
        <button type="button" className={(["report", "public", "residents", "settings"].includes(active) || mobileMoreOpen || settingsOpen) ? "active" : ""} aria-expanded={mobileMoreOpen} onClick={() => { setMobileMoreOpen(!mobileMoreOpen); setMobileMenuOpen(false); }}>
          <Grid2X2 size={20} /><span>Lainnya</span>
        </button>
      </nav>
      <main className="main">
        <div className="connection-status" style={{ display: "none" }}></div>
        <header className="topbar apphead">

  <button
    type="button"
    className="mobile-menu-toggle"
    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
    aria-label="Buka atau tutup menu"
  >
    {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
  </button>

  <div className="apphead-copy">
    <span className="eyebrow">
      {formatTanggalIndonesia()}
    </span>

    <h1>
      {active === "overview" ? <>
        <span className="apphead-greeting">Selamat datang,</span>
        <span className="apphead-username">{namaPengguna}</span>
      </> : active === "input" ? "Input pembayaran"
        : active === "cashflow" ? "Arus keuangan"
        : active === "recap" ? "Rekap bulanan"
        : active === "report" ? "Laporan warga"
        : active === "public" ? "Ringkasan publik"
        : active === "settings" ? "Pengaturan" : "Data warga"}
    </h1>
  </div>

  <div className="apphead-landscape" aria-hidden="true">
    <svg viewBox="0 0 400 170" preserveAspectRatio="xMaxYMax slice">
      {/* Lapisan bukit dan gelombang biru muda */}
      <path d="M0 132 Q55 108 112 126 T225 118 T330 106 T400 112 V170 H0Z" fill="#55B8F2" opacity=".28"/>
      <path d="M0 145 Q72 119 142 138 T275 127 T400 128 V170 H0Z" fill="#8BD8FF" opacity=".40"/>
      <path d="M0 157 Q92 137 170 151 T315 142 T400 146 V170 H0Z" fill="#B8E9FF" opacity=".48"/>

      {/* Siluet pepohonan di belakang rumah */}
      <g fill="#65C4F5" opacity=".68">
        <path d="M34 145V91h9v54z M18 104Q38 55 58 104Q55 130 38 130Q21 130 18 104Z"/>
        <path d="M77 145V105h7v40z M64 113Q80 78 95 113Q93 132 80 132Q67 132 64 113Z"/>
        <path d="M337 145V93h9v52z M320 106Q341 54 362 106Q359 132 341 132Q323 132 320 106Z"/>
        <path d="M377 145V111h6v34z M366 117Q380 88 394 117Q392 134 380 134Q368 134 366 117Z"/>
      </g>

      {/* Rumah utama dan rumah kecil sebagai siluet, tanpa garis tepi kontras */}
      <g fill="#78C9F4" opacity=".78">
        <path d="M105 145V78L169 29L235 78V145Z"/>
        <path d="M91 82L169 19L249 82L237 91L169 38L103 91Z"/>
        <path d="M130 93H153V118H130Z M181 93H205V118H181Z" fill="#238BCB" opacity=".56"/>
        <path d="M159 119H181V145H159Z" fill="#238BCB" opacity=".50"/>
        <path d="M246 145V96L293 61L342 96V145Z" fill="#63B9EB" opacity=".82"/>
        <path d="M236 99L293 53L352 99L342 107L293 69L246 107Z" fill="#7CCBF1"/>
        <path d="M264 108H280V126H264Z M300 108H317V126H300Z" fill="#238BCB" opacity=".54"/>
      </g>
    </svg>
  </div>
  <button type="button" className="apphead-logout" aria-label="Keluar dari aplikasi" title="Keluar" onClick={() => requestConfirmation("Apakah Anda yakin ingin keluar dari aplikasi?", () => onSignOut?.())}>
    <LogOut size={19} strokeWidth={2.5} />
  </button>

</header>
        {notice && <div className="toast"><span>✓</span>{notice}</div>}
        {active === "overview" && !settingsOpen && <Overview
  communityIdentityLine={communityIdentityLine}
  entries={entries}
  cashOut={cashOut}
  otherIncome={otherIncome}
  runningBalance={runningBalance}
  openingBalance={openingBalance}
  manualAdjustment={manualAdjustment}
  setActive={setActive}
  setSettingsOpen={setSettingsOpen}
  onSignOut={onSignOut}
  requestConfirmation={requestConfirmation}
/>}
        {active === "input" && !settingsOpen && <InputView {...{ block, setBlock, autoSubBlock, paymentSubBlock, setPaymentSubBlock, resident, setResident, clean, setClean, kas, setKas, other, setOther, paymentPeriod, setPaymentPeriod, addEntry, residents, editingEntry, setEditingEntry }} />}
        {active === "cashflow" && !settingsOpen && <Cashflow
          entries={entries}
          cashOut={cashOut}
          otherIncome={otherIncome}
          runningBalance={runningBalance}
          addExpense={addExpense}
          expenseTitle={expenseTitle}
          setExpenseTitle={setExpenseTitle}
          expenseRecipient={expenseRecipient}
          setExpenseRecipient={setExpenseRecipient}
          expenseAmount={expenseAmount}
          setExpenseAmount={setExpenseAmount}
          expensePeriod={expensePeriod}
          setExpensePeriod={setExpensePeriod}
          editingExpense={editingExpense}
          setEditingExpense={setEditingExpense}
          startEditExpense={startEditExpense}
          deleteExpense={deleteExpense}
          cancelExpenseEdit={cancelExpenseEdit}
          addOtherIncomeEntry={addOtherIncomeEntry}
          otherIncomeTitle={otherIncomeTitle}
          setOtherIncomeTitle={setOtherIncomeTitle}
          otherIncomeSourceName={otherIncomeSourceName}
          setOtherIncomeSourceName={setOtherIncomeSourceName}
          otherIncomeAmount={otherIncomeAmount}
          setOtherIncomeAmount={setOtherIncomeAmount}
          otherIncomePeriod={otherIncomePeriod}
          setOtherIncomePeriod={setOtherIncomePeriod}
          editingOtherIncome={editingOtherIncome}
          setEditingOtherIncome={setEditingOtherIncome}
          startEditOtherIncome={startEditOtherIncome}
          deleteOtherIncome={deleteOtherIncome}
          cancelOtherIncomeEdit={cancelOtherIncomeEdit}
          openReceipt={openReceipt}
        />}
        {active === "recap" && !settingsOpen && <Recap
  communityIdentityLine={communityIdentityLine}
  communityLocationLine={communityLocationLine}
  entries={entries}
  total={total}
  residents={residents}
  recapSearch={recapSearch}
  setRecapSearch={setRecapSearch}
  startEditEntry={startEditEntry}
  deleteEntry={deleteEntry}
  openReceipt={openReceipt}
/>}
        {active === "report" && !settingsOpen && <ResidentReport entries={entries} cashOut={cashOut} otherIncome={otherIncome} runningBalance={runningBalance} openingBalance={openingBalance} manualAdjustment={manualAdjustment} residents={residents} communityIdentityLine={communityIdentityLine} communityLocationLine={communityLocationLine} />}
        {active === "public" && !settingsOpen && <PublicSummary entries={entries} cashOut={cashOut} otherIncome={otherIncome} openingBalance={openingBalance} manualAdjustment={manualAdjustment} communityIdentityLine={communityIdentityLine} communityLocationLine={communityLocationLine} />}
        {settingsOpen && <SettingsPanel backupData={backupData} restoreData={restoreData} resetData={resetData} openingBalance={openingBalance} setOpeningBalance={setOpeningBalance} manualAdjustment={manualAdjustment} setManualAdjustment={setManualAdjustment} balanceHistory={balanceHistory} setBalanceHistory={setBalanceHistory} setNotice={setNotice} communityIdentity={communityIdentity} setCommunityIdentity={setCommunityIdentity} communityIdentityLine={communityIdentityLine} communityLocationLine={communityLocationLine} />}
        {active === "residents" && !settingsOpen && <Residents {...{ residents, residentName, setResidentName, residentBlock, setResidentBlock, residentSubBlock, setResidentSubBlock, addResident, editingResident, setEditingResident, startEditResident, deleteResident, residentSearch, setResidentSearch, residentFilter, setResidentFilter, residentSubFilter, setResidentSubFilter, communityIdentityLine, communityLocationLine }} />}
      </main>
      {confirmDialog && (
  <ModalPortal>
  <div
    className={`confirm-animation-backdrop${confirmClosing ? " is-closing" : ""}`}
    onClick={() => closeConfirmDialog(false)}
    style={{
      position: "fixed",
      inset: 0,
      zIndex: 99999,
      background: "rgba(15, 23, 42, 0.55)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px"
    }}
  >
    <div
      className="confirm-animation-dialog"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onClick={(e) => e.stopPropagation()}
      style={{
        width: "100%",
        maxWidth: "390px",
        background: "#FFFFFF",
        borderRadius: "16px",
        padding: "24px",
        boxShadow: "0 20px 60px rgba(0,0,0,.22)",
        border: "1px solid #DCE5EF"
      }}
    >
      <div style={{
        width: "44px",
        height: "44px",
        borderRadius: "12px",
        background: "#DBEAFE",
        color: "#173B65",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "23px",
        marginBottom: "16px"
      }}>
        !
      </div>

      <h3
        id="confirm-title"
        style={{
          margin: "0 0 10px",
          color: "#102A43",
          fontSize: "18px",
          fontWeight: 700
        }}
      >
        Konfirmasi tindakan
      </h3>

      <p
        id="confirm-message"
        style={{
          margin: "0 0 24px",
          color: "#64748B",
          fontSize: "14px",
          lineHeight: 1.6
        }}
      >
        {confirmDialog.message}
      </p>

      <div style={{
        display: "flex",
        justifyContent: "flex-end",
        gap: "10px"
      }}>
        <button
          type="button"
          onClick={() => closeConfirmDialog(false)}
          style={{
            padding: "11px 18px",
            borderRadius: "9px",
            border: "1px solid #DCE5EF",
            background: "#FFFFFF",
            color: "#475569",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          Batal
        </button>

        <button
          type="button"
          onClick={handleConfirmAction}
          style={{
            padding: "11px 18px",
            borderRadius: "9px",
            border: "none",
            background: "#173B65",
            color: "#FFFFFF",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          Ya, lanjutkan
        </button>
      </div>
    </div>
  </div>
  </ModalPortal>
)}
      {receiptData && (
        <ReceiptPreviewModal
          receipt={receiptData}
          communityIdentityLine={communityIdentityLine}
          communityLocationLine={communityLocationLine}
          onClose={() => setReceiptData(null)}
        />
      )}
    </div>
  );
}


const KASWARGA_RECEIPT_PRINT_CSS = String.raw`
.receipt-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483000 !important;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(9, 28, 53, .62);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}
.receipt-modal {
  display: flex;
  flex-direction: column;
  gap: 13px;
  width: min(100%, 690px);
  max-height: 94vh;
  max-height: 94dvh;
  padding: 18px;
  overflow: hidden;
  border: 1px solid #d7e6f7;
  border-radius: 20px;
  background: #f3f8ff;
  box-shadow: 0 25px 80px rgba(4, 25, 54, .32);
  color: #173b65;
}
.receipt-modal-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex: 0 0 auto;
}
.receipt-modal-toolbar h2 {
  margin: 4px 0 3px;
  color: #123663;
  font-size: 20px;
  font-weight: 800;
}
.receipt-modal-toolbar p {
  margin: 0;
  color: #647b98;
  font-size: 11px;
  line-height: 1.45;
}
.receipt-close {
  display: grid;
  place-items: center;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border: 1px solid #d4e2f2;
  border-radius: 11px;
  background: #fff;
  color: #31577f;
  cursor: pointer;
}
.receipt-print-sheet {
  width: min(100%, 397px);
  min-height: 560px;
  max-height: 100%;
  flex: 1 1 auto;
  align-self: center;
  overflow: auto;
  padding: 27px 30px 22px;
  border: 1px solid #d4e5f8;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 8px 24px rgba(29, 78, 128, .09);
  color: #152f50;
  font-family: Inter, 'DM Sans', Arial, sans-serif;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.receipt-paper-header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.receipt-logo-mark {
  display: grid;
  place-items: center;
  flex: 0 0 54px;
  width: 54px;
  height: 54px;
  border-radius: 15px;
  background: linear-gradient(145deg, #1688ef, #073d89 76%);
  color: #fff;
  font-size: 39px;
  font-weight: 900;
  line-height: 1;
  letter-spacing: -.12em;
  padding-right: 5px;
  box-shadow: 0 7px 16px rgba(18, 101, 183, .2), inset 0 1px 0 rgba(255,255,255,.5);
}
.receipt-paper-brand {
  display: grid;
  gap: 3px;
  min-width: 0;
  flex: 1;
}
.receipt-paper-brand strong {
  color: #123d76;
  font-size: 19px;
  font-weight: 900;
  letter-spacing: -.04em;
}
.receipt-paper-brand span {
  color: #526d8d;
  font-size: 10px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.receipt-brand-house {
  flex: 0 0 58px;
  width: 58px;
  color: #58a9e8;
}
.receipt-brand-house svg { display: block; width: 100%; height: auto; }
.receipt-blue-rule {
  height: 4px;
  margin: 16px 0 17px;
  border-radius: 8px;
  background: linear-gradient(90deg, #06458f, #1688ef 68%, #72d5f4);
}
.receipt-paper-title { text-align: center; margin: 0 0 19px; }
.receipt-paper-title > span {
  display: block;
  color: #6380a1;
  font-size: 8px;
  font-weight: 800;
  letter-spacing: .16em;
}
.receipt-paper-title h2 {
  margin: 6px 0 4px;
  color: #123f78;
  font-size: 21px;
  font-weight: 900;
  letter-spacing: .015em;
}
.receipt-expense .receipt-paper-title h2 { color: #174a76; }
.receipt-paper-title small { color: #7186a0; font-size: 9px; font-weight: 600; }
.receipt-party-block {
  display: grid;
  gap: 4px;
  margin-bottom: 13px;
  padding: 12px 14px;
  border-left: 4px solid #1688ef;
  border-radius: 0 10px 10px 0;
  background: #eef6ff;
}
.receipt-expense .receipt-party-block {
  border-left-color: #d28b42;
  background: #fff7ed;
}
.receipt-party-block span { color: #627b99; font-size: 10px; }
.receipt-party-block strong { color: #173b65; font-size: 15px; font-weight: 800; overflow-wrap: anywhere; }
.receipt-party-block small { color: #7186a0; font-size: 9px; }
.receipt-info-table { display: grid; gap: 0; margin: 0 0 12px; }
.receipt-info-table > div {
  display: grid;
  grid-template-columns: minmax(105px, .85fr) minmax(0, 1.5fr);
  gap: 12px;
  padding: 8px 2px;
  border-bottom: 1px solid #e8eff7;
  font-size: 10px;
  line-height: 1.45;
}
.receipt-info-table span { color: #7186a0; }
.receipt-info-table b { color: #203d5e; font-weight: 700; text-align: right; overflow-wrap: anywhere; }
.receipt-breakdown { margin: 12px 0; }
.receipt-breakdown-head, .receipt-breakdown-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 3px;
  font-size: 10px;
}
.receipt-breakdown-head {
  border-bottom: 1px solid #cdddf0;
  color: #557494;
  font-size: 9px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: .08em;
}
.receipt-breakdown-row { border-bottom: 1px dashed #e5edf6; color: #526d8d; }
.receipt-breakdown-row b { color: #203d5e; white-space: nowrap; }
.receipt-total-block {
  display: grid;
  gap: 5px;
  margin-top: 15px;
  padding: 14px 16px;
  border: 1px solid #c7def8;
  border-radius: 12px;
  background: linear-gradient(110deg, #eaf4ff, #f7fbff);
}
.receipt-expense .receipt-total-block { border-color: #f1d5b6; background: linear-gradient(110deg, #fff4e8, #fffaf4); }
.receipt-total-block span { color: #5d7898; font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: .09em; }
.receipt-total-block strong { color: #103e78; font-size: 25px; line-height: 1.15; font-weight: 900; letter-spacing: -.04em; }
.receipt-expense .receipt-total-block strong { color: #9a5a21; }
.receipt-total-block small { color: #627b99; font-size: 9px; line-height: 1.45; }
.receipt-thankyou { margin: 15px 0 18px; color: #6b8099; font-size: 9px; line-height: 1.55; text-align: center; font-style: italic; }
.receipt-signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin: 15px 0 17px; text-align: center; }
.receipt-signatures > div { display: flex; flex-direction: column; align-items: center; min-width: 0; }
.receipt-signatures span { color: #687f9a; font-size: 9px; font-weight: 700; }
.receipt-signature-space { width: 100%; height: 48px; border-bottom: 1px solid #9fb2c8; margin-bottom: 5px; }
.receipt-signatures b { color: #385777; font-size: 9px; font-weight: 700; overflow-wrap: anywhere; }
.receipt-paper-footer {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 2px solid #d5e8fb;
  color: #879bb2;
  font-size: 8px;
}
.receipt-paper-footer b { color: #38628e; white-space: nowrap; }
.receipt-modal-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: 0 0 auto;
}
.receipt-modal-actions p { margin: 0; color: #6d829e; font-size: 10px; line-height: 1.4; }
.receipt-modal-actions > div { display: flex; gap: 8px; flex: 0 0 auto; }
.receipt-modal-actions button { min-height: 42px; padding: 0 14px; display: inline-flex; justify-content: center; align-items: center; gap: 7px; white-space: nowrap; }
.receipt-action-btn {
  min-height: 40px;
  padding: 0 13px;
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 7px;
  border: 1px solid #8bb9e8;
  border-radius: 9px;
  background: linear-gradient(180deg, #fff, #f1f7ff);
  color: #14579c;
  font: 700 12px 'DM Sans', sans-serif;
  cursor: pointer;
}
.receipt-action-btn:hover { background: #e8f3ff; border-color: #4b98df; }
.cashflow-receipt-actions { display: grid !important; grid-template-columns: 1fr 1fr; gap: 9px; }
.cashflow-receipt-actions .receipt-action-btn { grid-column: 1 / -1; }
.cashflow-receipt-actions button { width: 100%; min-width: 0; }
.recap-payment-actions { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.recap-payment-actions button { width: 100%; min-width: 0; }
@media (max-width: 560px) {
  .receipt-backdrop { padding: 8px; align-items: center; }
  .receipt-modal { width: 100%; max-height: 96vh; max-height: 96dvh; padding: 11px; gap: 9px; border-radius: 16px; }
  .receipt-modal-toolbar h2 { font-size: 17px; }
  .receipt-modal-toolbar p { font-size: 9px; }
  .receipt-print-sheet { width: min(100%, 397px); min-height: 560px; padding: 17px 16px 14px; border-radius: 9px; }
  .receipt-logo-mark { flex-basis: 43px; width: 43px; height: 43px; font-size: 32px; border-radius: 12px; }
  .receipt-paper-brand strong { font-size: 16px; }
  .receipt-paper-brand span { font-size: 8px; }
  .receipt-brand-house { flex-basis: 46px; width: 46px; }
  .receipt-blue-rule { margin: 11px 0 13px; }
  .receipt-paper-title { margin-bottom: 13px; }
  .receipt-paper-title h2 { font-size: 18px; }
  .receipt-party-block { padding: 9px 11px; }
  .receipt-info-table > div { grid-template-columns: minmax(90px, .8fr) minmax(0, 1.3fr); gap: 8px; padding: 6px 1px; font-size: 9px; }
  .receipt-total-block { padding: 11px 13px; }
  .receipt-total-block strong { font-size: 22px; }
  .receipt-signature-space { height: 37px; }
  .receipt-modal-actions { flex-direction: column; align-items: stretch; }
  .receipt-modal-actions p { text-align: center; }
  .receipt-modal-actions > div { display: grid; grid-template-columns: 1fr 1fr; }
  .receipt-modal-actions button { padding: 0 8px; font-size: 11px; }
  .cashflow-receipt-actions { grid-template-columns: 1fr !important; }
  .cashflow-receipt-actions .receipt-action-btn { grid-column: auto; }
  .recap-payment-actions { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
}
`;

function ReceiptPreviewModal({ receipt, communityIdentityLine, communityLocationLine, onClose }) {
  const closeReceiptRef = useRef(onClose);
  closeReceiptRef.current = onClose;

  useEffect(() => {
    document.body.classList.add("receipt-dialog-open");

    // Tambahkan satu entri riwayat khusus selama popup kuitansi terbuka.
    // Tombol Back Android/gestur tepi akan menutup popup, bukan keluar aplikasi.
    const previousState = window.history.state;
    const marker = { ...(previousState && typeof previousState === "object" ? previousState : {}), __kaswargaReceiptModal: true };
    try { window.history.pushState(marker, "", window.location.href); } catch (error) {}

    let closedByBack = false;
    const closeFromBack = () => {
      if (closedByBack) return;
      closedByBack = true;
      closeReceiptRef.current?.();
    };
    const onPopState = () => closeFromBack();
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeFromBack();
      }
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("receipt-dialog-open");
      // Jika popup ditutup lewat tombol X, buang entri riwayat modal.
      // Jika ditutup oleh Back, entri tersebut sudah ter-pop.
      if (!closedByBack && window.history.state?.__kaswargaReceiptModal) {
        try { window.history.back(); } catch (error) {}
      }
    };
  }, []);

  if (!receipt) return null;
  const isIncome = receipt.direction === "masuk";
  const total = Number(receipt.amount || 0);
  const signatoryLeft = isIncome ? "Penyetor" : "Penerima";
  const signatoryRight = "Bendahara";
  const partyHasName = Boolean(receipt.partyName) && !["Tidak dicatat", "Belum dicantumkan", "Nama warga belum diisi"].includes(receipt.partyName);
  const receiptSheetRef = useRef(null);
  const printAction = () => {
    const source = receiptSheetRef.current;
    if (!source) {
      window.alert("Pratinjau kuitansi belum siap. Silakan tutup lalu buka kembali kuitansi.");
      return;
    }

    // Cetak melalui dokumen sementara di TAB YANG SAMA. V5 memakai window.open()
    // yang pada perangkat tertentu melempar halaman ke Mi Browser/aplikasi lain;
    // akibatnya pengguna tertinggal di halaman cetak dan sulit kembali ke popup.
    // Blob URL menjaga dokumen cetak tetap terisolasi, tetapi riwayat sebelumnya
    // tetap berisi aplikasi + popup kuitansi.
    try {
      const receiptClone = source.cloneNode(true);
      const pageStyles = `
        * { box-sizing: border-box; }
        html, body {
          width: 105mm !important;
          min-width: 105mm !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #eaf1f9 !important;
          color: #152f50 !important;
          font-family: Inter, 'DM Sans', Arial, sans-serif !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          gap: 12px;
          padding: 0 !important;
        }
        .receipt-print-sheet {
          display: flex !important;
          flex: 0 0 auto !important;
          flex-direction: column !important;
          box-sizing: border-box !important;
          width: 105mm !important;
          min-width: 105mm !important;
          max-width: 105mm !important;
          height: 148mm !important;
          min-height: 148mm !important;
          max-height: 148mm !important;
          align-self: center !important;
          margin: 0 !important;
          padding: 4.5mm 5mm 4mm !important;
          overflow: hidden !important;
          border: 1px solid #d4e5f8 !important;
          border-radius: 3mm !important;
          background: #fff !important;
          box-shadow: 0 8px 24px rgba(29, 78, 128, .12) !important;
          color: #152f50 !important;
          font-family: Inter, 'DM Sans', Arial, sans-serif !important;
          break-inside: avoid !important;
          page-break-inside: avoid !important;
        }
        .receipt-print-sheet, .receipt-print-sheet * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .receipt-paper-header { gap: 10px !important; }
        .receipt-logo-mark {
          flex-basis: 46px !important; width: 46px !important; height: 46px !important;
          border-radius: 12px !important; font-size: 33px !important; padding-right: 4px !important;
        }
        .receipt-paper-brand { gap: 2px !important; }
        .receipt-paper-brand strong { font-size: 16px !important; line-height: 1.12 !important; }
        .receipt-paper-brand span { font-size: 7.5px !important; line-height: 1.2 !important; }
        .receipt-brand-house { flex-basis: 43px !important; width: 43px !important; }
        .receipt-blue-rule { height: 3px !important; margin: 9px 0 10px !important; }
        .receipt-paper-title { margin: 0 0 10px !important; }
        .receipt-paper-title > span { font-size: 6.5px !important; line-height: 1.15 !important; }
        .receipt-paper-title h2 { margin: 4px 0 3px !important; font-size: 17px !important; line-height: 1.1 !important; }
        .receipt-paper-title small { font-size: 7px !important; line-height: 1.2 !important; }
        .receipt-party-block { gap: 2px !important; margin-bottom: 8px !important; padding: 7px 9px !important; }
        .receipt-party-block span { font-size: 7.2px !important; line-height: 1.15 !important; }
        .receipt-party-block strong { font-size: 11px !important; line-height: 1.2 !important; }
        .receipt-party-block small { font-size: 6.8px !important; line-height: 1.15 !important; }
        .receipt-info-table { margin: 0 0 6px !important; }
        .receipt-info-table > div {
          grid-template-columns: minmax(78px, .8fr) minmax(0, 1.2fr) !important;
          gap: 5px !important; padding: 4px 1px !important;
          font-size: 7.5px !important; line-height: 1.18 !important;
        }
        .receipt-info-table b { line-height: 1.18 !important; }
        .receipt-breakdown { margin: 6px 0 !important; }
        .receipt-breakdown-head, .receipt-breakdown-row {
          gap: 6px !important; padding: 4px 2px !important;
          font-size: 7.5px !important; line-height: 1.18 !important;
        }
        .receipt-breakdown-head { font-size: 6.8px !important; line-height: 1.15 !important; }
        .receipt-total-block {
          gap: 3px !important; margin-top: 7px !important; padding: 8px 10px !important;
          border-radius: 9px !important;
        }
        .receipt-total-block span { font-size: 6.8px !important; line-height: 1.15 !important; }
        .receipt-total-block strong { font-size: 19px !important; line-height: 1.1 !important; }
        .receipt-total-block small { font-size: 6.8px !important; line-height: 1.2 !important; }
        .receipt-thankyou { margin: 7px 0 8px !important; font-size: 6.8px !important; line-height: 1.25 !important; }
        .receipt-signatures { gap: 16px !important; margin: 7px 0 !important; }
        .receipt-signatures span { font-size: 6.8px !important; line-height: 1.15 !important; }
        .receipt-signature-space { height: 21px !important; margin-bottom: 4px !important; }
        .receipt-signatures b { font-size: 6.8px !important; line-height: 1.15 !important; }
        .receipt-paper-footer {
          gap: 6px !important; margin-top: auto !important; padding-top: 6px !important;
          border-top: 1px solid #d5e8fb !important; font-size: 6px !important; line-height: 1.2 !important;
        }
        .receipt-paper-footer b { font-size: 6px !important; }
        #receipt-print-return-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 7px;
          margin: 12px 0 22px;
          padding: 0 12px;
          color: #607894;
          font: 12px/1.4 Inter, 'DM Sans', Arial, sans-serif;
          text-align: center;
        }
        #receipt-print-return {
          min-height: 42px;
          padding: 0 17px;
          border: 1px solid #9bbce0;
          border-radius: 11px;
          background: linear-gradient(180deg, #fff, #edf5ff);
          color: #174a7a;
          box-shadow: 0 4px 12px rgba(20, 67, 117, .08);
          font: 700 13px Inter, 'DM Sans', Arial, sans-serif;
          cursor: pointer;
        }
        @media print {
          @page { size: A6 portrait; margin: 0; }
          html, body {
            width: 105mm !important; height: 148mm !important;
            min-width: 105mm !important; min-height: 148mm !important;
            max-width: 105mm !important; max-height: 148mm !important;
            margin: 0 !important; padding: 0 !important;
            overflow: hidden !important; background: #fff !important;
          }
          body { display: block !important; }
          .receipt-print-sheet {
            width: 105mm !important; min-width: 105mm !important; max-width: 105mm !important;
            height: 148mm !important; min-height: 148mm !important; max-height: 148mm !important;
            margin: 0 !important; border-radius: 2.5mm !important;
            box-shadow: none !important; page-break-after: avoid !important; break-after: avoid !important;
          }
          #receipt-print-return-wrap { display: none !important; }
        }
      `;

      const printHtml = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>Kuitansi Kas Warga</title>
  <style>${KASWARGA_RECEIPT_PRINT_CSS}\n${pageStyles}</style>
</head>
<body>
  ${receiptClone.outerHTML}
  <div id="receipt-print-return-wrap">
    <span>Setelah dialog cetak ditutup, halaman akan kembali ke aplikasi secara otomatis.</span>
    <button id="receipt-print-return" type="button">Kembali ke aplikasi Kas Warga</button>
  </div>
  <script>
    (function () {
      var returned = false;
      var printRequested = false;
      var hiddenDuringPrint = false;
      function returnToApp() {
        if (returned) return;
        returned = true;
        try { window.history.back(); } catch (error) {}
      }
      var returnButton = document.getElementById('receipt-print-return');
      if (returnButton) returnButton.addEventListener('click', returnToApp);
      window.addEventListener('afterprint', function () {
        window.setTimeout(returnToApp, 350);
      }, { once: true });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden && printRequested) hiddenDuringPrint = true;
        else if (!document.hidden && hiddenDuringPrint && printRequested) {
          window.setTimeout(returnToApp, 350);
        }
      });
      window.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') returnToApp();
      });
      function startPrint() {
        if (printRequested || returned) return;
        printRequested = true;
        window.setTimeout(function () {
          if (returned) return;
          try { window.focus(); window.print(); }
          catch (error) {
            var note = document.querySelector('#receipt-print-return-wrap span');
            if (note) note.textContent = 'Dialog cetak tidak terbuka otomatis. Tekan tombol kembali, lalu coba Cetak sekali lagi.';
          }
        }, 550);
      }
      if (document.readyState === 'complete') startPrint();
      else window.addEventListener('load', startPrint, { once: true });
    })();
  </script>
</body>
</html>`;

      try {
        sessionStorage.setItem("kaswarga-pending-receipt-after-print", JSON.stringify(receipt));
      } catch (storageError) {
        // Cetak tetap bisa berjalan meskipun penyimpanan sesi tidak tersedia.
      }
      const blob = new Blob([printHtml], { type: "text/html;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      window.__kasWargaReceiptPrintBlobUrl = blobUrl;
      window.location.assign(blobUrl);
    } catch (error) {
      window.alert("Dokumen cetak kuitansi tidak dapat disiapkan. Silakan coba kembali.");
    }
  };

  return (
    <ModalPortal>
      <div className="receipt-backdrop" onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
        <section className="receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-modal-title">
          <div className="receipt-modal-toolbar">
            <div>
              <span className="eyebrow">Kas Warga · Dokumen transaksi</span>
              <h2 id="receipt-modal-title">Pratinjau kuitansi</h2>
              <p>Periksa rincian sebelum dicetak atau disimpan sebagai PDF.</p>
            </div>
            <button type="button" className="receipt-close" aria-label="Tutup pratinjau kuitansi" onClick={onClose}><X size={20} /></button>
          </div>

          <article ref={receiptSheetRef} className={`receipt-print-sheet ${isIncome ? "receipt-income" : "receipt-expense"}`}>
            <header className="receipt-paper-header">
              <div className="receipt-logo-mark" aria-hidden="true">K</div>
              <div className="receipt-paper-brand">
                <strong>KAS WARGA</strong>
                <span>{communityIdentityLine || "RT / RW"}</span>
                {communityLocationLine && <span>{communityLocationLine}</span>}
              </div>
              <div className="receipt-brand-house" aria-hidden="true">
                <svg viewBox="0 0 72 58">
                  <path d="M7 29 36 5l29 24v24H7Z" fill="currentColor" opacity=".22" />
                  <path d="M2 30 36 2l34 28M27 53V34h18v19M13 31v-9h9v9" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </header>
            <div className="receipt-blue-rule" />

            <div className="receipt-paper-title">
              <span>BUKTI TRANSAKSI KAS WARGA</span>
              <h2>{isIncome ? "TANDA TERIMA" : "BUKTI PENGELUARAN KAS"}</h2>
              <small>Nomor: {receipt.receiptNumber}</small>
            </div>

            <div className="receipt-party-block">
              <span>{receipt.partyLabel}</span>
              <strong>{receipt.partyName || "Tidak dicatat"}</strong>
              {receipt.reference && <small>{receipt.reference}</small>}
            </div>

            <div className="receipt-info-table">
              <div><span>Tanggal transaksi</span><b>{receipt.date || "-"}</b></div>
              <div><span>Periode</span><b>{receipt.period || "-"}</b></div>
              <div><span>Keperluan</span><b>{receipt.purpose || "-"}</b></div>
            </div>

            {receipt.details?.length > 0 && (
              <div className="receipt-breakdown">
                <div className="receipt-breakdown-head"><span>Rincian</span><span>Jumlah</span></div>
                {receipt.details.map((item, index) => (
                  <div className="receipt-breakdown-row" key={`${item.label}-${index}`}>
                    <span>{item.label}</span><b>{money(item.amount)}</b>
                  </div>
                ))}
              </div>
            )}

            <div className="receipt-total-block">
              <span>{isIncome ? "Jumlah diterima" : "Jumlah dibayarkan"}</span>
              <strong>{money(total)}</strong>
              <small>Terbilang: {terbilangRupiah(total)}</small>
            </div>

            <p className="receipt-thankyou">
              {isIncome
                ? "Terima kasih atas kontribusi dan partisipasi Anda untuk lingkungan kita."
                : "Pengeluaran ini dicatat sebagai bagian dari pengelolaan kas warga."}
            </p>

            <div className="receipt-signatures">
              <div>
                <span>{signatoryLeft}</span>
                <div className="receipt-signature-space" />
                <b>{partyHasName ? receipt.partyName : "(................................)"}</b>
              </div>
              <div>
                <span>{signatoryRight}</span>
                <div className="receipt-signature-space" />
                <b>(................................)</b>
              </div>
            </div>

            <footer className="receipt-paper-footer">
              <span>Dokumen diterbitkan melalui aplikasi Kas Warga.</span>
              <b>{communityIdentityLine || "Kas Warga"}</b>
            </footer>
          </article>

          <div className="receipt-modal-actions">
            <p>Untuk membuat PDF, pilih <b>Simpan sebagai PDF</b> pada dialog cetak.</p>
            <div>
              <button type="button" className="receipt-action-btn" onClick={printAction}><Download size={16} /> Simpan PDF</button>
              <button type="button" className="primary-btn" onClick={printAction}><Printer size={16} /> Cetak</button>
            </div>
          </div>
        </section>
      </div>
    </ModalPortal>
  );
}

function Logo({ large = false }) { return <span className={`brand-mark ${large ? "large" : ""}`} aria-label="Logo Kas Warga"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 10v28M12 24l20-14M12 24l21 14" fill="none" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M29 10h7v7M30 38h6v-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><path d="M8 42h32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity=".65"/></svg></span>; }
function LoginScreen({ onLogin, communityIdentityLine = "RT 26 / RW 04", communityLocationLine = "" }) { return <main className="login-screen"><div className="login-art"><div className="login-orbit orbit-one" /><div className="login-orbit orbit-two" /><div className="login-sun" /><div className="login-logo-lockup"><Logo large /></div></div><section className="login-card"><div className="brand login-brand"><Logo /><div><strong>kas warga</strong><small>{communityIdentityLine}</small>{communityLocationLine && <small>{communityLocationLine}</small>}</div></div><span className="eyebrow">Ruang bendahara</span><h1>Kelola kas warga,<br/><em>tanpa ribet.</em></h1><p className="login-copy">Masuk untuk mencatat iuran, memantau arus kas, dan membagikan laporan yang transparan.</p><button className="login-btn" type="button" onClick={onLogin}>Masuk ke aplikasi <span>→</span></button><small className="login-note">Akses lokal untuk pengelola kas RT</small></section></main>; }

function SettingsPanel({
  backupData, restoreData, resetData,
  openingBalance, setOpeningBalance,
  manualAdjustment, setManualAdjustment,
  balanceHistory, setBalanceHistory, setNotice,
  communityIdentity, setCommunityIdentity,
  communityIdentityLine, communityLocationLine
}) {
  const [identityDraft, setIdentityDraft] = useState({
    ...DEFAULT_COMMUNITY_IDENTITY,
    ...(communityIdentity || {}),
  });

  useEffect(() => {
    setIdentityDraft({
      ...DEFAULT_COMMUNITY_IDENTITY,
      ...(communityIdentity || {}),
    });
  }, [communityIdentity]);

  const updateIdentityField = (field, value) =>
    setIdentityDraft((current) => ({ ...current, [field]: value }));

  const saveIdentity = (event) => {
    event.preventDefault();
    const nextIdentity = {
      rtNumber: String(identityDraft.rtNumber || "").trim(),
      rwNumber: String(identityDraft.rwNumber || "").trim(),
      kelurahan: String(identityDraft.kelurahan || "").trim(),
      kecamatan: String(identityDraft.kecamatan || "").trim(),
      kabupatenKota: String(identityDraft.kabupatenKota || "").trim(),
    };

    if (!nextIdentity.rtNumber || !nextIdentity.rwNumber) {
      setNotice("Nomor RT dan RW wajib diisi.");
      setTimeout(() => setNotice(""), 2600);
      return;
    }
    if (!/^[0-9A-Za-z.-]{1,5}$/.test(nextIdentity.rtNumber) ||
        !/^[0-9A-Za-z.-]{1,5}$/.test(nextIdentity.rwNumber)) {
      setNotice("Nomor RT dan RW maksimal 5 karakter.");
      setTimeout(() => setNotice(""), 2600);
      return;
    }

    setCommunityIdentity(nextIdentity);
    setNotice("Identitas berhasil diperbarui. Perubahan akan disinkronkan ke Supabase.");
    setTimeout(() => setNotice(""), 3200);
  };

  const saveBalanceChange = (event) => {
    event.preventDefault();
    setBalanceHistory([{ id: Date.now(), date: new Date().toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }), opening: openingBalance, correction: manualAdjustment }, ...balanceHistory]);
    setNotice("Perubahan saldo dicatat");
    setTimeout(() => setNotice(""), 2200);
  };

  return <section className="content settings-panel">
    <div className="form-intro">
      <div className="notebook-icon"><Settings2 size={25} /></div>
      <div><h2>Pengaturan data</h2><p>Kelola identitas lingkungan dan data kas warga.</p></div>
    </div>

    <form className="identity-settings" onSubmit={saveIdentity}>
      <div className="identity-settings-heading">
        <span className="eyebrow">Identitas aplikasi</span>
        <h3>Atur nama RT / RW</h3>
        <p>Identitas ini digunakan pada halaman login, header aplikasi, laporan, dan hasil ekspor.</p>
      </div>
      <div className="identity-settings-grid">
        <label>Nomor RT
          <input type="text" inputMode="numeric" maxLength={5} value={identityDraft.rtNumber} onChange={(e) => updateIdentityField("rtNumber", e.target.value)} placeholder="Contoh: 26" required />
        </label>
        <label>Nomor RW
          <input type="text" inputMode="numeric" maxLength={5} value={identityDraft.rwNumber} onChange={(e) => updateIdentityField("rwNumber", e.target.value)} placeholder="Contoh: 04" required />
        </label>
        <label>Desa / Kelurahan
          <input type="text" maxLength={100} value={identityDraft.kelurahan} onChange={(e) => updateIdentityField("kelurahan", e.target.value)} placeholder="Nama desa atau kelurahan" />
        </label>
        <label>Kecamatan
          <input type="text" maxLength={100} value={identityDraft.kecamatan} onChange={(e) => updateIdentityField("kecamatan", e.target.value)} placeholder="Nama kecamatan" />
        </label>
        <label className="identity-wide">Kabupaten / Kota
          <input type="text" maxLength={100} value={identityDraft.kabupatenKota} onChange={(e) => updateIdentityField("kabupatenKota", e.target.value)} placeholder="Contoh: Kabupaten Malang" />
        </label>
      </div>
      <div className="identity-preview">
        <span className="eyebrow">Pratinjau identitas</span>
        <strong>KAS WARGA</strong>
        <b>RT {identityDraft.rtNumber || "—"} / RW {identityDraft.rwNumber || "—"}</b>
        {(identityDraft.kelurahan || identityDraft.kecamatan || identityDraft.kabupatenKota) && (
          <small>{[
            identityDraft.kelurahan ? `Kel. ${identityDraft.kelurahan}` : "",
            identityDraft.kecamatan ? `Kec. ${identityDraft.kecamatan}` : "",
            identityDraft.kabupatenKota || "",
          ].filter(Boolean).join(" · ")}</small>
        )}
      </div>
      <button className="primary-btn identity-save-btn" type="submit"><Check size={18} /> Simpan identitas</button>
    </form>

    <form className="balance-settings" onSubmit={saveBalanceChange}>
      <div><span className="eyebrow">Saldo awal kas</span><h3>Atur saldo awal</h3><p>Nilai ini menjadi titik awal perhitungan saldo berjalan.</p></div>
      <div className="settings-inputs">
        <label>Saldo awal<div className="input-money"><span>Rp</span><input type="number" min="0" value={openingBalance} onChange={e => setOpeningBalance(Number(e.target.value || 0))} /></div></label>
        <label>Koreksi manual<div className="input-money"><span>Rp</span><input type="number" value={manualAdjustment} onChange={e => setManualAdjustment(Number(e.target.value || 0))} /></div></label>
        <button className="primary-btn" type="submit"><Plus size={18} /> Simpan koreksi</button>
      </div>
    </form>

    <div className="history-card">
      <div className="section-head"><div><span className="eyebrow">Audit saldo</span><h2>Riwayat perubahan</h2></div></div>
      {balanceHistory.length === 0 ? <p className="history-empty">Belum ada perubahan saldo atau koreksi.</p> : <div className="history-list">{balanceHistory.map(item => <div className="history-row" key={item.id}><span className="history-dot">↻</span><div><b>Saldo diperbarui</b><small>{item.date}</small></div><div className="history-values"><span>Awal: {money(item.opening)}</span><span>Koreksi: {item.correction >= 0 ? "+" : ""}{money(item.correction)}</span></div></div>)}</div>}
    </div>

    <div className="backup-card">
      <div><span className="eyebrow">Backup dan pemulihan</span><h3>Simpan salinan data kas</h3><p>Backup menyimpan identitas lingkungan, daftar warga, pembayaran iuran, pemasukan lain, pengeluaran, serta riwayat saldo dalam file JSON.</p></div>
      <div className="backup-actions">
        <button className="primary-btn" onClick={backupData}><FileText size={17} /> Backup data</button>
        <label className="restore-btn"><UploadIcon /> Pulihkan data<input type="file" accept="application/json,.json" onChange={restoreData} /></label>
      </div>
    </div>
    <div className="tip"><span>✦</span><div><b>Saran aman</b><p>Simpan file backup di tempat aman dan buat salinan baru setelah ada perubahan penting.</p></div></div>
  </section>;
}
function UploadIcon() { return <span className="upload-icon">↥</span>; }
function Overview({
  communityIdentityLine = "RT 26 / RW 04",
  entries = [],
  cashOut = [],
  otherIncome = [],
  runningBalance,
  openingBalance = 0,
  manualAdjustment = 0,
  setActive,
  setSettingsOpen,
  onSignOut,
  requestConfirmation
}) {
// Navigasi kartu rincian bulanan
const [monthlyPage, setMonthlyPage] = useState(null);
const [showAllMonthly, setShowAllMonthly] = useState(false);
  
// ============================================
// TOTAL PEMASUKAN DAN PENGELUARAN KESELURUHAN
// Untuk ditampilkan pada header navy
// ============================================

const totalIncome = entries.reduce(
  (sum, item) =>
    sum +
    Number(item.clean || 0) +
    Number(item.kas || 0) +
    Number(item.other || 0),
  0
) + otherIncome.reduce((sum, item) => sum + Number(item.amount || 0), 0);

const totalExpense = cashOut.reduce(
  (sum, item) => sum + Number(item.amount || 0),
  0
);

// ============================================
// MEMBACA BULAN DAN TAHUN BERDASARKAN PERIODE
// ============================================

const getHomeDateParts = (item) => {
  const value = String(item?.period || "").trim();

  if (!value) return null;

  let match;

  // Format: 2026-11 atau 2026-11-19
  match = value.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/);

  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;

    if (month >= 0 && month < 12) {
      return { year, month };
    }
  }

  // Format: 2026/11
  match = value.match(/^(\d{4})[/-](\d{1,2})$/);

  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;

    if (month >= 0 && month < 12) {
      return { year, month };
    }
  }

  // Format: 19/11/2026 atau 19-11-2026
  match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (match) {
    const year = Number(match[3]);
    const month = Number(match[2]) - 1;

    if (month >= 0 && month < 12) {
      return { year, month };
    }
  }

  // Format: 11/2026 atau 11-2026
  match = value.match(/^(\d{1,2})[/-](\d{4})$/);

  if (match) {
    const year = Number(match[2]);
    const month = Number(match[1]) - 1;

    if (month >= 0 && month < 12) {
      return { year, month };
    }
  }

  // Format: November 2026 atau 19 Nov 2026
  match = value.match(
    /(?:\d{1,2}\s+)?([A-Za-z]+)\s+(\d{4})/i
  );

  if (match) {
    const monthIndex = namaBulan.findIndex(
      (month) =>
        month.slice(0, 3).toLowerCase() ===
        match[1].slice(0, 3).toLowerCase()
    );

    if (monthIndex >= 0) {
      return {
        year: Number(match[2]),
        month: monthIndex
      };
    }
  }

  return null;
};

// ============================================
// PERIODE TAHUN BERJALAN
// ============================================

const today = new Date();
const currentYear = today.getFullYear();
const currentMonthIndex = today.getMonth();

// Menentukan periode terakhir dari seluruh data
const allPeriodDates = [
  ...entries.map((item) => getHomeDateParts(item)),
  ...cashOut.map((item) => getHomeDateParts(item)),
  ...otherIncome.map((item) => getHomeDateParts(item))
].filter(Boolean);

const latestPeriod = allPeriodDates.reduce(
  (latest, current) => {
    if (!latest) return current;

    const currentValue = current.year * 12 + current.month;
    const latestValue = latest.year * 12 + latest.month;

    return currentValue > latestValue ? current : latest;
  },
  null
);

// Periode akhir kartu mengikuti periode data terakhir,
// tetapi minimal sampai bulan berjalan
let lastDisplayYear = currentYear;
let lastDisplayMonth = currentMonthIndex;

if (
  latestPeriod &&
  (
    latestPeriod.year > currentYear ||
    (
      latestPeriod.year === currentYear &&
      latestPeriod.month > currentMonthIndex
    )
  )
) {
  lastDisplayYear = latestPeriod.year;
  lastDisplayMonth = latestPeriod.month;
}
  
// Total satu transaksi pembayaran
const getPaymentAmount = (item) =>
  Number(item.clean || 0) +
  Number(item.kas || 0) +
  Number(item.other || 0);


// ============================================
// REKAP PEMASUKAN DAN PENGELUARAN PER BULAN
// ============================================

const totalDisplayMonths =
  (lastDisplayYear - currentYear) * 12 +
  lastDisplayMonth + 1;

const monthlyTotals = Array.from(
  { length: totalDisplayMonths },
  () => ({
    income: 0,
    expense: 0
  })
);

let previousYearIncome = 0;
let previousYearExpense = 0;


// Hitung transaksi pembayaran
entries.forEach((item) => {
  const dateParts = getHomeDateParts(item);
  if (!dateParts) return;

  const amount = getPaymentAmount(item);

  if (dateParts.year < currentYear) {
    previousYearIncome += amount;
  }

  if (
    dateParts.year >= currentYear &&
    dateParts.month >= 0 &&
    dateParts.month < 12
  ) {
    const monthIndex =
      (dateParts.year - currentYear) * 12 +
      dateParts.month;

    if (monthlyTotals[monthIndex]) {
      monthlyTotals[monthIndex].income += amount;
    }
  }
});

// Pemasukan lain masuk ke perhitungan saldo dan rekap per bulan.
otherIncome.forEach((item) => {
  const dateParts = getHomeDateParts(item);
  if (!dateParts) return;

  const amount = Number(item.amount || 0);
  if (dateParts.year < currentYear) previousYearIncome += amount;

  if (dateParts.year >= currentYear && dateParts.month >= 0 && dateParts.month < 12) {
    const monthIndex = (dateParts.year - currentYear) * 12 + dateParts.month;
    if (monthlyTotals[monthIndex]) monthlyTotals[monthIndex].income += amount;
  }
});

// Hitung transaksi pengeluaran
cashOut.forEach((item) => {
  const dateParts = getHomeDateParts(item);
  if (!dateParts) return;

  const amount = Number(item.amount || 0);

  if (dateParts.year < currentYear) {
    previousYearExpense += amount;
  }

  if (
    dateParts.year >= currentYear &&
    dateParts.month >= 0 &&
    dateParts.month < 12
  ) {
    const monthIndex =
      (dateParts.year - currentYear) * 12 +
      dateParts.month;

    if (monthlyTotals[monthIndex]) {
      monthlyTotals[monthIndex].expense += amount;
    }
  }
});


// ============================================
// HITUNG SALDO AKHIR SECARA AKUMULATIF
// ============================================

let accumulatedBalance =
  Number(openingBalance || 0) +
  Number(manualAdjustment || 0) +
  previousYearIncome -
  previousYearExpense;

const monthlyRows = monthlyTotals.map((item, index) => {
  accumulatedBalance += item.income - item.expense;

  const monthDate = new Date(currentYear, index, 1);

  return {
    monthIndex: monthDate.getMonth(),
    year: monthDate.getFullYear(),
    monthName: namaBulan[monthDate.getMonth()],
    income: item.income,
    expense: item.expense,
    closingBalance: accumulatedBalance
  };
});
  // ============================================
// NAVIGASI KARTU BULANAN - 4 BULAN PER HALAMAN
// ============================================

// Jumlah halaman (setiap halaman berisi 4 bulan)
const totalMonthlyPages = Math.max(
  1,
  Math.ceil(monthlyRows.length / 4)
);

// Pertama kali dibuka, tampilkan kelompok periode terbaru
const activeMonthlyPage = Math.min(
  monthlyPage === null
    ? totalMonthlyPages - 1
    : monthlyPage,
  totalMonthlyPages - 1
);

// Posisi bulan yang ditampilkan
const firstVisibleIndex = activeMonthlyPage * 4;
const lastVisibleIndex = Math.min(
  firstVisibleIndex + 3,
  monthlyRows.length - 1
);

// Nama periode awal dan akhir halaman
const pageStartRow = monthlyRows[firstVisibleIndex];
const pageEndRow = monthlyRows[lastVisibleIndex];
  
  return (
    <section className="content">
    <div className="hero-card">
  <div>
    <span className="eyebrow light">
  Saldo kas berjalan · Keseluruhan
</span>

<div className="hero-number">
  {money(runningBalance)}
</div>

<span className="hero-note">
  <WalletCards size={15} />
  Saldo awal + total pemasukan − total pengeluaran + koreksi
</span>
    
<div className="hero-cashflow-details">

  {/* Total pemasukan */}
  <div className="hero-cashflow-item incoming">
    <span>
      <ArrowDownLeft size={15} />
      Total pemasukan
    </span>

    <b>{money(totalIncome)}</b>
  </div>

  {/* Total pengeluaran */}
  <div className="hero-cashflow-item outgoing">
    <span>
      <ArrowUpRight size={15} />
      Total pengeluaran
    </span>

    <b>{money(totalExpense)}</b>
  </div>
</div>

    <div className="hero-art">
    <div className="sun" />
    <div className="hill h1" />
    <div className="hill h2" />
    <WalletCards size={42} />
  </div>
</div>
</div>

<div className="section-head home-summary-head">
  <div>
    <span className="eyebrow">Ringkasan tahun berjalan</span>
    <h2>Saldo kas per bulan</h2>
  </div>


</div>
    
{/* KARTU RINCIAN SALDO KAS PER BULAN */}

<section className="home-monthly-card">

<div className="home-monthly-heading">
  <div>
    <span>RINCIAN BULANAN</span>
    <strong>Saldo kas per periode</strong>
  </div>

  <small>
    {monthlyRows[0]?.monthName} {monthlyRows[0]?.year}
    {" – "}
    {monthlyRows[monthlyRows.length - 1]?.monthName}{" "}
    {monthlyRows[monthlyRows.length - 1]?.year}
  </small>
</div>


{/* NAVIGASI HALAMAN BULANAN */}

{monthlyRows.length > 4 && !showAllMonthly && (
  <div className="home-monthly-pagination">

    <button
      type="button"
      disabled={activeMonthlyPage === 0}
      onClick={() => {
        setShowAllMonthly(false);
        setMonthlyPage(Math.max(0, activeMonthlyPage - 1));
      }}
    >
      ‹ Sebelumnya
    </button>

    <span>
      {pageStartRow?.monthName} {pageStartRow?.year}
      {" – "}
      {pageEndRow?.monthName} {pageEndRow?.year}
    </span>

    <button
      type="button"
      disabled={activeMonthlyPage >= totalMonthlyPages - 1}
      onClick={() => {
        setShowAllMonthly(false);
        setMonthlyPage(
          Math.min(totalMonthlyPages - 1, activeMonthlyPage + 1)
        );
      }}
    >
      Berikutnya ›
    </button>

  </div>
)}


{/* TOMBOL LIHAT SEMUA / TUTUP */}

{monthlyRows.length > 4 && (
  <div className="home-monthly-expand-wrap">

    <button
      type="button"
      onClick={() => {
        setShowAllMonthly((prev) => !prev);
      }}
    >
      {showAllMonthly
        ? "Tampilkan 4 Bulan ↑"
        : "Lihat Semua Periode ↓"}
    </button>

  </div>
)}
  <div className="home-monthly-list">

    {monthlyRows.map((item, index) => {

  // Sembunyikan bulan di luar halaman aktif pada mobile
  const isOutsidePage =
    !showAllMonthly &&
    (
      index < firstVisibleIndex ||
      index > lastVisibleIndex
    );

  return (
    <div
      key={`${item.year}-${item.monthIndex}`}
      className={`home-month-row ${
        item.year === currentYear &&
        item.monthIndex === currentMonthIndex
          ? "current"
          : ""
      } ${
        isOutsidePage ? "is-outside-page" : ""
      }`}
    >

      {/* Nama bulan dan saldo akhir */}
      <div className="home-month-row-top">

        <strong className="home-month-name">
          {item.monthName} {item.year}
        </strong>

        <div className="home-month-closing">
          <small>Saldo akhir</small>
          <b>{money(item.closingBalance)}</b>
        </div>

      </div>


      {/* Pemasukan dan pengeluaran bulanan */}
      <div className="home-month-flow">

        <span className="home-month-income">
          <ArrowDownLeft size={12} />
          Masuk
          <b>{money(item.income)}</b>
        </span>

        <span className="home-month-expense">
          <ArrowUpRight size={12} />
          Keluar
          <b>{money(item.expense)}</b>
        </span>

      </div>

    </div>
  );
})}
  </div>

  <div className="home-monthly-footnote">
    Saldo akhir merupakan akumulasi saldo awal,
    pemasukan, dan pengeluaran sampai akhir setiap bulan.
  </div>
</section>


      
  </section>
  );
}

function ThemedDropdown({
  value,
  onChange,
  options = [],
  className = "",
  disabled = false,
  placeholder = "Pilih pilihan",
  ariaLabel = "Pilih pilihan",
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const normalizedOptions = options.map((option) =>
    typeof option === "string"
      ? { value: option, label: option }
      : option
  );
  const selectedOption = normalizedOptions.find(
    (option) => String(option.value) === String(value)
  );

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div
      ref={dropdownRef}
      className={`themed-dropdown ${className} ${open ? "is-open" : ""}`.trim()}
    >
      <button
        type="button"
        className="themed-dropdown-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="themed-dropdown-value">
          {selectedOption?.label ?? placeholder}
        </span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>

      {open && !disabled && (
        <div className="themed-dropdown-menu" role="listbox" aria-label={ariaLabel}>
          {normalizedOptions.map((option) => {
            const selected = String(option.value) === String(value);
            return (
              <button
                key={`${String(option.value)}-${option.label}`}
                type="button"
                role="option"
                aria-selected={selected}
                className={`themed-dropdown-option ${selected ? "selected" : ""}`}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                <span>{option.label}</span>
                {selected && <Check size={17} strokeWidth={2.7} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Stat({ title, value, icon: Icon, tone, meta }) {

  // Ukuran nominal menyesuaikan panjang tulisan
  const valueText = String(value ?? "");

  const valueFontSize = Math.max(10,Math.min(18, 18 - Math.max(0, valueText.length - 9) * 0.7));

  return (
    <div className="stat-card">

      {/* Baris ikon dan judul */}
      <div className="stat-card-heading">

        <div className={`stat-icon ${tone}`}>
          <Icon size={16} />
        </div>

        <span
          className="eyebrow stat-card-title"
          data-tone={tone}
        >
          {title}
        </span>

      </div>

      {/* Nominal dan keterangan di bawah ikon */}
      <div className="stat-card-content">

        <strong style={{ fontSize: `${valueFontSize}px` }}>
          {value}
        </strong>

        <small>{meta}</small>

      </div>

    </div>
  );
}
function InputView({ block, setBlock, autoSubBlock, paymentSubBlock, setPaymentSubBlock, resident, setResident, clean, setClean, kas, setKas, other, setOther, paymentPeriod, setPaymentPeriod, addEntry, residents, editingEntry, setEditingEntry }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const totalPreview =
  Number(clean || 0) +
  Number(kas || 0) +
  Number(other || 0);
  const normalizedBlock = block.trim().toUpperCase();
  const subBlocksForBlock = [...new Set(residents.filter((r) => r.block.trim().toUpperCase() === normalizedBlock).map((r) => r.subBlock).filter(Boolean))].sort();
  const matchingResident = residents.find((r) => r.block.trim().toUpperCase() === normalizedBlock && r.subBlock === paymentSubBlock);
  const syncResident = (nextBlock, nextSubBlock) => {
    const match = residents.find((r) => r.block.trim().toUpperCase() === nextBlock.trim().toUpperCase() && r.subBlock === nextSubBlock);
    setResident(match?.name || "");
  };
  return <section className="content narrow"><div className="form-intro"><div className="notebook-icon"><BookOpen size={25} /></div><div><h2>Catat iuran warga</h2><p>Isi sekali, total dihitung otomatis. Praktis buat bendahara.</p></div></div><form
  className="form-card"
  onSubmit={(e) => {
    e.preventDefault();
    setPreviewOpen(true);
  }}
><div className="form-grid"><label>
  Periode pembayaran
  <ThemedDropdown
    value={paymentPeriod}
    onChange={setPaymentPeriod}
    options={getDaftarPeriode().map((periode) => ({ value: periode, label: periode }))}
    className="input-select"
    ariaLabel="Periode pembayaran"
  />
</label><label>Blok<input value={block} onChange={(e) => { const nextBlock = e.target.value.toUpperCase(); const firstSub = residents.find((r) => r.block.trim().toUpperCase() === nextBlock)?.subBlock || ""; setBlock(nextBlock); setPaymentSubBlock(firstSub); syncResident(nextBlock, firstSub); }} placeholder="Contoh: A" required /></label><label>Sub blok<ThemedDropdown
  value={paymentSubBlock}
  onChange={(nextValue) => { setPaymentSubBlock(nextValue); syncResident(block, nextValue); }}
  disabled={!normalizedBlock}
  placeholder={normalizedBlock ? "Pilih sub blok" : "Isi blok dahulu"}
  options={[
    { value: "", label: normalizedBlock ? "Pilih sub blok" : "Isi blok dahulu" },
    ...subBlocksForBlock.map((sub) => ({
      value: sub,
      label: `${sub} - ${residents.find((r) => r.block.trim().toUpperCase() === normalizedBlock && (r.subBlock || "").trim() === sub.trim())?.name || "Nama belum diisi"}`
    }))
  ]}
  className="input-select"
  ariaLabel="Sub blok"
/><small className="field-hint">Pilihan diambil dari Data Warga</small></label><label>Nama warga<input value={matchingResident?.name || resident} readOnly placeholder="Otomatis dari blok dan sub blok" /><small className="field-hint">Terisi otomatis dari Data Warga</small></label>{

/* INPUT IURAN KEBERSIHAN */}
<label>
  Iuran kebersihan
  <div className="input-money">
    <span>Rp</span>
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9.]*"
      value={formatNominalInput(clean)}
      onChange={(e) =>
        setClean(e.target.value.replace(/\D/g, ""))
      }
    />
  </div>
</label>

{/* INPUT IURAN KAS RT */}
<label>
  Iuran kas RT
  <div className="input-money">
    <span>Rp</span>
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9.]*"
      value={formatNominalInput(kas)}
      onChange={(e) =>
        setKas(e.target.value.replace(/\D/g, ""))
      }
    />
  </div>
</label>

{/* INPUT IURAN LAINNYA */}
<label>
  Iuran lainnya <em>opsional</em>
  <div className="input-money">
    <span>Rp</span>
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9.]*"
      value={formatNominalInput(other)}
      onChange={(e) =>
        setOther(e.target.value.replace(/\D/g, ""))
      }
    />
  </div>
</label></div><div className="total-row"><div><span>Total pembayaran</span><strong>{money(Number(clean || 0) + Number(kas || 0) + Number(other || 0))}</strong></div><button className="primary-btn" type="submit"><Plus size={18} /> {editingEntry ? "Simpan perubahan" : "Simpan pembayaran"}</button>{editingEntry && <button className="cancel-btn" type="button" onClick={() => setEditingEntry(null)}><X size={16} /> Batal</button>}
</div>
</form>

{/* POPUP KONFIRMASI PEMBAYARAN */}
{previewOpen && (
  <ModalPortal>
  <div className="payment-preview-backdrop">
    <div
      className="payment-preview-modal"
      role="dialog"
      aria-modal="true"
    >
      <div className="payment-preview-header">
        <div>
          <span className="eyebrow">KONFIRMASI TRANSAKSI</span>
          <h2>Periksa Pembayaran</h2>
        </div>
        <button
          type="button"
          onClick={() => setPreviewOpen(false)}
          className="payment-preview-close"
        >
          ×
        </button>
      </div>

      <div className="payment-preview-info">
        <div>
          <span>Nama warga</span>
          <strong>{matchingResident?.name || resident || "-"}</strong>
        </div>
        <div>
          <span>Blok / Sub blok</span>
          <strong>{block} / {paymentSubBlock || "-"}</strong>
        </div>
        <div>
          <span>Periode pembayaran</span>
          <strong>{paymentPeriod}</strong>
        </div>
        <div>
          <span>Tanggal pembayaran</span>
          <strong>
            {editingEntry?.date || getTanggalTransaksi()}
          </strong>
        </div>
      </div>

      <div className="payment-preview-details">
        <h3>Rincian Pembayaran</h3>

        <div>
          <span>Iuran kebersihan</span>
          <strong>{money(Number(clean || 0))}</strong>
        </div>

        <div>
          <span>Iuran kas RT</span>
          <strong>{money(Number(kas || 0))}</strong>
        </div>

        <div>
          <span>Iuran lainnya</span>
          <strong>{money(Number(other || 0))}</strong>
        </div>
      </div>

      <div className="payment-preview-total">
        <span>Total Pembayaran</span>
        <strong>{money(totalPreview)}</strong>
      </div>

      <p className="payment-preview-note">
        Pastikan nama warga dan nominal pembayaran
        sudah benar sebelum menyimpan.
      </p>

      <div className="payment-preview-actions">
        <button
          type="button"
          className="cancel-btn"
          onClick={() => setPreviewOpen(false)}
        >
          Batal
        </button>

        <button
          type="button"
          className="primary-btn"
          onClick={() => {
            addEntry();
            setPreviewOpen(false);
          }}
        >
          ✓ {editingEntry ? "Simpan Perubahan" : "Simpan Pembayaran"}
        </button>
      </div>
    </div>
  </div>
  </ModalPortal>
)}

<div className="tip">
<span>✦</span><div><b>Nama warga otomatis</b><p>Pilih blok dan sub blok, nama akan diambil langsung dari Data Warga.</p></div></div></section>;
}
function Cashflow({
  entries,
  cashOut,
  otherIncome = [],
  runningBalance,
  addExpense,
  expenseTitle,
  setExpenseTitle,
  expenseRecipient,
  setExpenseRecipient,
  expenseAmount,
  setExpenseAmount,
  expensePeriod,
  setExpensePeriod,
  editingExpense,
  setEditingExpense,
  startEditExpense,
  deleteExpense,
  cancelExpenseEdit,
  addOtherIncomeEntry,
  otherIncomeTitle,
  setOtherIncomeTitle,
  otherIncomeSourceName,
  setOtherIncomeSourceName,
  otherIncomeAmount,
  setOtherIncomeAmount,
  otherIncomePeriod,
  setOtherIncomePeriod,
  editingOtherIncome,
  setEditingOtherIncome,
  startEditOtherIncome,
  deleteOtherIncome,
  cancelOtherIncomeEdit,
  openReceipt
}) {
  const currentYear = String(new Date().getFullYear());
  const getYear = (value) => {
    const match = String(value || "").match(/\b(?:19|20)\d{2}\b/);
    return match ? match[0] : currentYear;
  };
  const years = [...new Set([
    currentYear,
    ...entries.map((item) => getYear(item.date || item.period)),
    ...cashOut.map((item) => getYear(item.date || item.period)),
    ...otherIncome.map((item) => getYear(item.period || item.date))
  ])].sort((a, b) => Number(b) - Number(a));
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [cashType, setCashType] = useState("semua");
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [selectedOtherIncome, setSelectedOtherIncome] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [activeEntryForm, setActiveEntryForm] = useState(null);
  const [showAllCashflowTransactions, setShowAllCashflowTransactions] = useState(false);

  useEffect(() => {
    if (selectedExpense && !cashOut.some((item) => item.id === selectedExpense.id)) {
      setSelectedExpense(null);
    }
  }, [cashOut, selectedExpense]);

  useEffect(() => {
    if (selectedOtherIncome && !otherIncome.some((item) => item.id === selectedOtherIncome.id)) {
      setSelectedOtherIncome(null);
    }
  }, [otherIncome, selectedOtherIncome]);

  useEffect(() => {
    if (editingExpense) setActiveEntryForm("expense");
    else if (editingOtherIncome) setActiveEntryForm("income");
  }, [editingExpense, editingOtherIncome]);

  const yearEntries = entries.filter((item) =>
    getYear(item.date || item.period) === selectedYear
  );
  const yearExpenses = cashOut.filter((item) =>
    getYear(item.date || item.period) === selectedYear
  );
  const yearOtherIncome = otherIncome.filter((item) =>
    getYear(item.period || item.date) === selectedYear
  );

  const cleanTotal = yearEntries.reduce((sum, item) => sum + Number(item.clean || 0), 0);
  const kasTotal = yearEntries.reduce((sum, item) => sum + Number(item.kas || 0), 0);
  const otherTotal = yearEntries.reduce((sum, item) => sum + Number(item.other || 0), 0);
  const otherIncomeTotal = yearOtherIncome.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const incoming = cleanTotal + kasTotal + otherTotal + otherIncomeTotal;
  const outgoing = yearExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const transactions = [
    ...yearEntries.map((item) => ({
      id: `in-${item.id}`,
      date: item.date || item.period || "-",
      title: `Iuran ${item.resident || "warga"}`,
      type: "masuk",
      amount: Number(item.clean || 0) + Number(item.kas || 0) + Number(item.other || 0),
      raw: item
    })),
    ...yearOtherIncome.map((item) => ({
      id: `other-in-${item.id}`,
      date: item.date || item.period || "-",
      title: item.title || "Pemasukan lain",
      type: "masuk",
      source: "otherIncome",
      amount: Number(item.amount || 0),
      raw: item
    })),
    ...yearExpenses.map((item) => ({
      id: `out-${item.id}`,
      date: item.date || item.period || "-",
      title: item.title || "Pengeluaran",
      type: "keluar",
      source: "expense",
      amount: Number(item.amount || 0),
      raw: item
    }))
  ].filter((item) => cashType === "semua" || item.type === cashType);

  const dateValue = (value) => {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.getTime();
    const monthIndex = namaBulan.findIndex((month) =>
      String(value).toLowerCase().includes(month.toLowerCase())
    );
    const year = Number(getYear(value));
    const day = Number(String(value).match(/\b\d{1,2}\b/)?.[0] || 1);
    return monthIndex >= 0 ? new Date(year, monthIndex, day).getTime() : 0;
  };
  transactions.sort((a, b) => dateValue(b.date) - dateValue(a.date));

  const openExpenseForm = () => {
    if (activeEntryForm === "expense" && !editingExpense) setActiveEntryForm(null);
    else setActiveEntryForm("expense");
  };
  const openIncomeForm = () => {
    if (activeEntryForm === "income" && !editingOtherIncome) setActiveEntryForm(null);
    else setActiveEntryForm("income");
  };

  return (
    <section className="content cashflow-page cashflow-redesign">
      <div className="recap-banner cashflow-banner">
        <div>
          <span className="eyebrow light">Catatan keuangan</span>
          <h2>Arus Kas</h2>
          <p>Pantau pemasukan, pengeluaran, dan saldo kas warga.</p>
        </div>
      </div>

      <div className="cashflow-filter-row">
        <label>
          <span>Tahun</span>
          <ThemedDropdown
            value={selectedYear}
            onChange={setSelectedYear}
            options={years.map((year) => ({ value: year, label: year }))}
            className="input-select"
            ariaLabel="Filter tahun arus kas"
          />
        </label>
        <label>
          <span>Jenis kas</span>
          <ThemedDropdown
            value={cashType}
            onChange={setCashType}
            options={[
              { value: "semua", label: "Semua kas" },
              { value: "masuk", label: "Kas masuk" },
              { value: "keluar", label: "Kas keluar" }
            ]}
            className="input-select"
            ariaLabel="Filter jenis kas"
          />
        </label>
      </div>

      <div className="cashflow-summary-grid">
        <article className="cashflow-summary-card incoming">
          <span><ArrowDownLeft size={17} /> Total kas masuk</span>
          <strong>{money(incoming)}</strong>
          <small>Tahun {selectedYear}</small>
        </article>
        <article className="cashflow-summary-card outgoing">
          <span><ArrowUpRight size={17} /> Total kas keluar</span>
          <strong>{money(outgoing)}</strong>
          <small>Tahun {selectedYear}</small>
        </article>
        <article className="cashflow-summary-card balance">
          <span><WalletCards size={17} /> Saldo kas berjalan</span>
          <strong>{money(runningBalance)}</strong>
          <small>Akumulasi seluruh periode</small>
        </article>
      </div>

      <section className="cashflow-category-card">
        <div className="cashflow-section-heading">
          <div>
            <span className="eyebrow">Rincian pemasukan</span>
            <h3>Total pemasukan tahun {selectedYear}</h3>
          </div>
        </div>
        <div className="cashflow-category-row">
          <span><i className="category-dot clean" /> Iuran kebersihan</span>
          <strong>{money(cleanTotal)}</strong>
        </div>
        <div className="cashflow-category-row">
          <span><i className="category-dot kas" /> Iuran kas RT</span>
          <strong>{money(kasTotal)}</strong>
        </div>
        <div className="cashflow-category-row">
          <span><i className="category-dot other" /> Iuran lainnya</span>
          <strong>{money(otherTotal)}</strong>
        </div>
        <div className="cashflow-category-row">
          <span><i className="category-dot other-income" /> Pemasukan lain</span>
          <strong>{money(otherIncomeTotal)}</strong>
        </div>
      </section>

      <div className="cashflow-entry-actions">
  {/* Tombol Input Pengeluaran */}
  <button
    type="button"
    className="cashflow-entry-trigger expense"
    onClick={openExpenseForm}
  >
    <ArrowUp size={17} strokeWidth={2.5} />
    {editingExpense ? "Ubah Pengeluaran" : "Input Pengeluaran"}
  </button>

  {/* Tombol Input Pemasukan Lain */}
  <button
    type="button"
    className="cashflow-entry-trigger income"
    onClick={openIncomeForm}
  >
    <ArrowDown size={17} strokeWidth={2.5} />
    {editingOtherIncome ? "Ubah Pemasukan Lain" : "Pemasukan Lain"}
  </button>
</div>
      {activeEntryForm === "expense" && (
        <div className="cashflow-entry-panel">
          <form className="expense-form" onSubmit={(event) => {
            if (!expenseTitle.trim() || parseNominalInput(expenseAmount) <= 0) {
              event.preventDefault();
              return;
            }
            addExpense(event);
            setActiveEntryForm(null);
          }}>
            <div>
              <span className="eyebrow">Catatan kas keluar</span>
              <h2>{editingExpense ? "Ubah pengeluaran" : "Catat uang keluar"}</h2>
            </div>
            <label>
              Periode pengeluaran
              <ThemedDropdown
                value={expensePeriod}
                onChange={setExpensePeriod}
                options={getDaftarPeriode().map((period) => ({ value: period, label: period }))}
                className="input-select"
                ariaLabel="Periode pengeluaran"
              />
            </label>
            <input
              placeholder="Nama penerima uang (opsional)"
              value={expenseRecipient}
              onChange={(event) => setExpenseRecipient(event.target.value)}
            />
            <input
              placeholder="Keterangan pengeluaran"
              value={expenseTitle}
              onChange={(event) => setExpenseTitle(event.target.value)}
              required
            />
            <div className="input-money">
              <span>Rp</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Jumlah pengeluaran"
                value={formatNominalInput(expenseAmount)}
                onChange={(event) => setExpenseAmount(event.target.value.replace(/\D/g, ""))}
                required
              />
            </div>
            <div className="cashflow-form-actions">
              <button className="primary-btn" type="submit">
                <Plus size={18} /> {editingExpense ? "Simpan perubahan" : "Simpan pengeluaran"}
              </button>
              {editingExpense && (
                <button type="button" className="secondary-btn" onClick={() => {
                  cancelExpenseEdit();
                  setActiveEntryForm(null);
                }}>
                  Batal
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {activeEntryForm === "income" && (
        <div className="cashflow-entry-panel">
          <form className="expense-form" onSubmit={(event) => {
            if (!otherIncomeTitle.trim() || parseNominalInput(otherIncomeAmount) <= 0) {
              event.preventDefault();
              return;
            }
            addOtherIncomeEntry(event);
            setActiveEntryForm(null);
          }}>
            <div>
              <span className="eyebrow">Catatan kas masuk</span>
              <h2>{editingOtherIncome ? "Ubah pemasukan lain" : "Catat pemasukan lain"}</h2>
            </div>
            <label>
              Periode pemasukan
              <ThemedDropdown
                value={otherIncomePeriod}
                onChange={setOtherIncomePeriod}
                options={getDaftarPeriode().map((period) => ({ value: period, label: period }))}
                className="input-select"
                ariaLabel="Periode pemasukan lain"
              />
            </label>
            <input
              placeholder="Nama penyetor / sumber dana (opsional)"
              value={otherIncomeSourceName}
              onChange={(event) => setOtherIncomeSourceName(event.target.value)}
            />
            <input
              placeholder="Keterangan pemasukan"
              value={otherIncomeTitle}
              onChange={(event) => setOtherIncomeTitle(event.target.value)}
              required
            />
            <div className="input-money">
              <span>Rp</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Jumlah pemasukan"
                value={formatNominalInput(otherIncomeAmount)}
                onChange={(event) => setOtherIncomeAmount(event.target.value.replace(/\D/g, ""))}
                required
              />
            </div>
            <div className="cashflow-form-actions">
              <button className="primary-btn" type="submit">
                <Plus size={18} /> {editingOtherIncome ? "Simpan perubahan" : "Simpan pemasukan"}
              </button>
              {editingOtherIncome && (
                <button type="button" className="secondary-btn" onClick={() => {
                  cancelOtherIncomeEdit();
                  setActiveEntryForm(null);
                }}>
                  Batal
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <section className="cashflow-activity">
        <div className="cashflow-section-heading">
          <div>
            <span className="eyebrow">Riwayat transaksi</span>
            <h3>Aktivitas kas</h3>
          </div>
          <small>{transactions.length} transaksi</small>
        </div>
        {transactions.length ? (
          <>
            <div className={`cashflow-transaction-list ${showAllCashflowTransactions ? "expanded" : ""}`}>
              {transactions.map((item) => {
                const canOpenDetails = true;
                const detailLabel = item.source === "otherIncome" ? "Pemasukan lain" : item.type === "masuk" ? "Iuran warga" : "Kas keluar";
                const openDetails = () => {
                  if (item.source === "otherIncome") setSelectedOtherIncome(item.raw);
                  else if (item.type === "keluar") setSelectedExpense(item.raw);
                  else setSelectedPayment(item.raw);
                };
                return (
                  <article
                    className={`cashflow-transaction-card ${canOpenDetails ? "is-clickable" : ""}`}
                    key={item.id}
                    role={canOpenDetails ? "button" : undefined}
                    tabIndex={canOpenDetails ? 0 : undefined}
                    onClick={canOpenDetails ? openDetails : undefined}
                    onKeyDown={canOpenDetails ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openDetails();
                      }
                    } : undefined}
                  >
                    <div className={`cashflow-transaction-icon ${item.type}`}>
                      {item.type === "masuk" ? <ArrowDownLeft size={19} /> : <ArrowUpRight size={19} />}
                    </div>
                    <div className="cashflow-transaction-main">
                      <strong>{item.title}</strong>
                      <span>{item.date} · {detailLabel}</span>
                    </div>
                    <div className={`cashflow-transaction-amount ${item.type}`}>
                      {item.type === "masuk" ? "+" : "−"}{money(item.amount)}
                      <small className="cashflow-tap-hint">Lihat rincian</small>
                    </div>
                  </article>
                );
              })}
            </div>

            {transactions.length > 5 && (
              <div className="cashflow-view-all-wrap">
                <button type="button" className="cashflow-view-all" onClick={() => setShowAllCashflowTransactions((prev) => !prev)}>
                  {showAllCashflowTransactions ? "Tampilkan Lebih Sedikit ↑" : "Lihat Semua Transaksi ↓"}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="cashflow-empty">Belum ada transaksi untuk filter yang dipilih.</div>
        )}
      </section>

      {selectedPayment && (
        <ModalPortal>
          <div className="cashflow-detail-backdrop" onClick={() => setSelectedPayment(null)}>
            <section className="cashflow-detail-modal" role="dialog" aria-modal="true" aria-labelledby="cashflow-payment-detail-title" onClick={(event) => event.stopPropagation()}>
              <div className="cashflow-detail-heading">
                <div>
                  <span className="eyebrow">Rincian uang masuk</span>
                  <h3 id="cashflow-payment-detail-title">Iuran {selectedPayment.resident || "warga"}</h3>
                </div>
                <button type="button" className="cashflow-detail-close" aria-label="Tutup rincian" onClick={() => setSelectedPayment(null)}><X size={19} /></button>
              </div>
              <div className="cashflow-detail-amount"><span>Total pembayaran</span><strong>{money(Number(selectedPayment.clean || 0) + Number(selectedPayment.kas || 0) + Number(selectedPayment.other || 0))}</strong></div>
              <div className="cashflow-detail-row"><span>Tanggal transaksi</span><strong>{selectedPayment.date || "-"}</strong></div>
              <div className="cashflow-detail-row"><span>Periode iuran</span><strong>{selectedPayment.period || "-"}</strong></div>
              <div className="cashflow-detail-row"><span>Blok / Sub blok</span><strong>{[selectedPayment.block, selectedPayment.subBlock].filter(Boolean).join(" / ") || "-"}</strong></div>
              <div className="cashflow-detail-row"><span>Iuran kebersihan</span><strong>{money(selectedPayment.clean || 0)}</strong></div>
              <div className="cashflow-detail-row"><span>Iuran kas RT</span><strong>{money(selectedPayment.kas || 0)}</strong></div>
              <div className="cashflow-detail-row"><span>Iuran lainnya</span><strong>{money(selectedPayment.other || 0)}</strong></div>
              <div className="cashflow-detail-actions cashflow-receipt-actions">
                <button type="button" className="primary-btn" onClick={() => openReceipt("payment", selectedPayment)}><Printer size={16} /> Cetak kuitansi</button>
              </div>
            </section>
          </div>
        </ModalPortal>
      )}

      {selectedExpense && (
        <ModalPortal>
        <div className="cashflow-detail-backdrop" onClick={() => setSelectedExpense(null)}>
          <section className="cashflow-detail-modal" role="dialog" aria-modal="true" aria-labelledby="cashflow-expense-detail-title" onClick={(event) => event.stopPropagation()}>
            <div className="cashflow-detail-heading">
              <div>
                <span className="eyebrow">Rincian pengeluaran</span>
                <h3 id="cashflow-expense-detail-title">{selectedExpense.title || "Pengeluaran"}</h3>
              </div>
              <button type="button" className="cashflow-detail-close" aria-label="Tutup rincian" onClick={() => setSelectedExpense(null)}><X size={19} /></button>
            </div>
            <div className="cashflow-detail-amount"><span>Total pengeluaran</span><strong>{money(selectedExpense.amount)}</strong></div>
            <div className="cashflow-detail-row"><span>Tanggal transaksi</span><strong>{selectedExpense.date || "-"}</strong></div>
            <div className="cashflow-detail-row"><span>Periode</span><strong>{selectedExpense.period || "-"}</strong></div>
            <div className="cashflow-detail-row"><span>Penerima</span><strong>{selectedExpense.recipient || selectedExpense.paidTo || selectedExpense.receiver || "Belum dicantumkan"}</strong></div>
            <div className="cashflow-detail-actions cashflow-receipt-actions">
              <button type="button" className="receipt-action-btn" onClick={() => openReceipt("expense", selectedExpense)}><Printer size={16} /> Cetak kuitansi</button>
              <button type="button" className="primary-btn" onClick={() => {
                const expense = selectedExpense;
                setSelectedExpense(null);
                startEditExpense(expense);
              }}><Pencil size={16} /> Edit pengeluaran</button>
              <button type="button" className="danger-btn" onClick={() => {
                const id = selectedExpense.id;
                setSelectedExpense(null);
                deleteExpense(id);
              }}><Trash2 size={16} /> Hapus pengeluaran</button>
            </div>
          </section>
        </div>
        </ModalPortal>
      )}

      {selectedOtherIncome && (
        <ModalPortal>
        <div className="cashflow-detail-backdrop" onClick={() => setSelectedOtherIncome(null)}>
          <section className="cashflow-detail-modal" role="dialog" aria-modal="true" aria-labelledby="cashflow-income-detail-title" onClick={(event) => event.stopPropagation()}>
            <div className="cashflow-detail-heading">
              <div>
                <span className="eyebrow">Rincian pemasukan lain</span>
                <h3 id="cashflow-income-detail-title">{selectedOtherIncome.title || "Pemasukan lain"}</h3>
              </div>
              <button type="button" className="cashflow-detail-close" aria-label="Tutup rincian" onClick={() => setSelectedOtherIncome(null)}><X size={19} /></button>
            </div>
            <div className="cashflow-detail-amount"><span>Total pemasukan</span><strong>{money(selectedOtherIncome.amount)}</strong></div>
            <div className="cashflow-detail-row"><span>Tanggal transaksi</span><strong>{selectedOtherIncome.date || "-"}</strong></div>
            <div className="cashflow-detail-row"><span>Periode</span><strong>{selectedOtherIncome.period || "-"}</strong></div>
            <div className="cashflow-detail-row"><span>Penyetor / sumber dana</span><strong>{selectedOtherIncome.sourceName || selectedOtherIncome.from || selectedOtherIncome.payer || "Belum dicantumkan"}</strong></div>
            <div className="cashflow-detail-actions cashflow-receipt-actions">
              <button type="button" className="receipt-action-btn" onClick={() => openReceipt("otherIncome", selectedOtherIncome)}><Printer size={16} /> Cetak kuitansi</button>
              <button type="button" className="primary-btn" onClick={() => {
                const item = selectedOtherIncome;
                setSelectedOtherIncome(null);
                startEditOtherIncome(item);
              }}><Pencil size={16} /> Edit pemasukan</button>
              <button type="button" className="danger-btn" onClick={() => {
                const id = selectedOtherIncome.id;
                setSelectedOtherIncome(null);
                deleteOtherIncome(id);
              }}><Trash2 size={16} /> Hapus pemasukan</button>
            </div>
          </section>
        </div>
        </ModalPortal>
      )}
    </section>
  );
}
function ResidentReport({
  entries,
  cashOut,
  otherIncome = [],
  runningBalance,
  openingBalance = 0,
  manualAdjustment = 0,
  communityIdentityLine = "RT 26 / RW 04",
  communityLocationLine = ""
}) {
  const [reportPeriod, setReportPeriod] = useState(getPeriodeSekarang());

  // Data pemasukan sesuai periode yang dipilih
  const reportEntries = sortPaymentEntries(
    entries.filter(e => cocokPeriode(e, reportPeriod))
  );

  const reportExpenses = cashOut.filter(
    e => cocokPeriode(e, reportPeriod)
  );
  const reportOtherIncome = otherIncome.filter(
    item => cocokPeriode(item, reportPeriod)
  );

  // Total pemasukan keseluruhan
  const incoming = reportEntries.reduce(
    (sum, e) =>
      sum +
      Number(e.clean || 0) +
      Number(e.kas || 0) +
      Number(e.other || 0),
    0
  ) + reportOtherIncome.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  // Total pengeluaran
  const outgoing = reportExpenses.reduce(
    (sum, e) => sum + Number(e.amount || 0),
    0
  );

  // Saldo laporan
  const reportBalance =
    reportPeriod === "Semua periode"
      ? runningBalance
      : Number(openingBalance || 0) +
        incoming -
        outgoing +
        Number(manualAdjustment || 0);

  // =====================================
  // REKAP PEMASUKAN BERDASARKAN BLOK
  // DAN PERIODE IURAN
  // =====================================

  const groupedIncome = Object.values(
    reportEntries.reduce((groups, e) => {

      const block = String(e.block || "Tanpa blok")
        .trim()
        .toUpperCase();

      // Gunakan periode iuran, bukan tanggal pembayaran
      const period =
        e.period || periodeDariTanggal(e.date) || "Periode tidak diketahui";

      const key = `${block}|${period}`;

      if (!groups[key]) {
        groups[key] = {
          block,
          period,
          total: 0
        };
      }

      // Jumlahkan seluruh kategori iuran warga
      groups[key].total +=
        Number(e.clean || 0) +
        Number(e.kas || 0) +
        Number(e.other || 0);

      return groups;

    }, {})
  );

  // Urutkan berdasarkan periode, kemudian blok
  groupedIncome.sort((a, b) => {
    const [monthA, yearA] = a.period.split(" ");
    const [monthB, yearB] = b.period.split(" ");

    const indexA = namaBulan.indexOf(monthA);
    const indexB = namaBulan.indexOf(monthB);

    const orderA =
      Number(yearA) * 12 + (indexA >= 0 ? indexA : 0);

    const orderB =
      Number(yearB) * 12 + (indexB >= 0 ? indexB : 0);

    return (
      orderA - orderB ||
      compareNatural(a.block, b.block)
    );
  });

  return (
    <section className="content report-page">

      
<div className="report-toolbar">
  <div>
    <span className="eyebrow">Dokumen warga</span>
    <h2>Laporan Pertanggungjawaban</h2>
    <p className="subcopy">
      Ringkasan kas {communityIdentityLine}.
    </p>
  </div>
</div>

{/* FILTER DAN TOMBOL CETAK */}
<div className="report-controls">

  <label className="report-period-control">
    Pilih bulan laporan

    <ThemedDropdown
      value={reportPeriod}
      onChange={setReportPeriod}
      options={[
        { value: "Semua periode", label: "Semua periode" },
        ...getDaftarPeriode().map(periode => ({
          value: periode,
          label: periode
        }))
      ]}
      className="input-select"
      ariaLabel="Periode laporan"
    />
  </label>

  <button
    className="primary-btn"
    onClick={() => window.print()}
  >
    <FileText size={17} />
    Cetak / Simpan PDF
  </button>

</div>
      
      <div className="report-paper">

        <div className="report-heading">
          <div>
            <div className="report-kicker">
              {communityIdentityLine}
            </div>
            {communityLocationLine && <p className="report-community-location">{communityLocationLine}</p>}

            <h1>Laporan Pertanggungjawaban Kas</h1>

            <p>
              {reportPeriod === "Semua periode"
                ? "Semua periode"
                : `Periode ${reportPeriod}`}
            </p>
          </div>
        </div>

        <p className="report-intro">
          Ringkasan pemasukan dan pengeluaran kas warga
          untuk diketahui bersama.
        </p>

        {/* RINGKASAN KEUANGAN */}
        <div className="report-stats">
          <div>
            <span>Total pemasukan</span>
            <b>{money(incoming)}</b>
          </div>

          <div>
            <span>Total pengeluaran</span>
            <b>{money(outgoing)}</b>
          </div>

          <div>
            <span>Saldo kas saat ini</span>
            <b>{money(reportBalance)}</b>
          </div>
        </div>

        {/* RINCIAN PEMASUKAN PER BLOK */}
        <h3>Rincian pemasukan</h3>

        <table>
          <tbody>
            {groupedIncome.length > 0 || reportOtherIncome.length > 0 ? (
              <>
              {groupedIncome.map((item, index) => (
                <tr key={`${item.block}-${item.period}-${index}`}>
                  <td>
                    Pemasukan iuran blok {item.block}
                    {" "}periode {item.period}
                  </td>

                  <td>
                    <strong>{money(item.total)}</strong>
                  </td>
                </tr>
              ))}
              {reportOtherIncome.map((item) => (
                <tr key={`other-income-${item.id}`}>
                  <td>Pemasukan lain — {item.title} ({item.period || item.date || "-"})</td>
                  <td><strong>{money(item.amount)}</strong></td>
                </tr>
              ))}
              </>
            ) : (
              <tr>
                <td colSpan="2">
                  Tidak ada pemasukan pada periode ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* RINCIAN PENGELUARAN TETAP */}
        <h3>Rincian pengeluaran</h3>

        <table>
          <tbody>
            {reportExpenses.length > 0 ? (
              reportExpenses.map(e => (
                <tr key={e.id}>
                  <td>{e.title}</td>
                  <td>{e.date}</td>
                  <td>{money(e.amount)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="3">
                  Tidak ada pengeluaran pada periode ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="report-footer">
          <p>
            Demikian laporan ini dibuat untuk dapat
            diketahui bersama.
          </p>

          <div>
            <span>Bendahara RT</span>
            <strong>Bendahara RT</strong>
          </div>
        </div>

      </div>
    </section>
  );
}
function PublicSummary({ entries, cashOut, otherIncome = [], openingBalance, manualAdjustment, communityIdentityLine = "RT 26 / RW 04", communityLocationLine = "" }) {
  const [period, setPeriod] = useState(getPeriodeSekarang());
  const periodEntries = entries.filter((e) => cocokPeriode(e, period));
  const periodExpenses = cashOut.filter((e) => cocokPeriode(e, period));
  const periodOtherIncome = otherIncome.filter((item) => cocokPeriode(item, period));
  const cleanTotal = periodEntries.reduce((sum, e) => sum + Number(e.clean || 0), 0);
  const kasTotal = periodEntries.reduce((sum, e) => sum + Number(e.kas || 0), 0);
  const otherTotal = periodEntries.reduce((sum, e) => sum + Number(e.other || 0), 0);
  const otherIncomeTotal = periodOtherIncome.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const income = cleanTotal + kasTotal + otherTotal + otherIncomeTotal;
  const expense = periodExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const balance = Number(openingBalance || 0) + income - expense + Number(manualAdjustment || 0);
  return <section className="content public-summary">
    <div className="public-heading"><div><span className="eyebrow">Informasi untuk warga</span><h2>Laporan Kas Warga</h2><p>{communityIdentityLine}{communityLocationLine ? ` · ${communityLocationLine}` : ""} · Ringkasan terbuka pengelolaan kas</p></div><div className="public-controls"><label>Pilih periode<ThemedDropdown value={period} onChange={setPeriod} options={[{value:"Semua periode",label:"Semua periode"}, ...getDaftarPeriode().map(periode=>({value:periode,label:periode}))]} className="public-period-select" ariaLabel="Pilih periode ringkasan publik" /></label><button className="primary-btn" onClick={() => window.print()}><FileText size={16}/> Cetak / Simpan PDF</button></div></div>
    <div className="privacy-note"><span>✓</span><div><b>Tampilan publik, data pribadi disembunyikan</b><p>Tidak menampilkan nama warga, nomor rumah, blok, atau rincian pembayaran per orang.</p></div></div>
    <div className="public-kpis"><article className="public-kpi income"><span>Total pemasukan</span><strong>{money(income)}</strong><small>Periode {period}</small></article><article className="public-kpi expense"><span>Total pengeluaran</span><strong>{money(expense)}</strong><small>Periode {period}</small></article><article className="public-kpi balance"><span>Saldo akhir</span><strong>{money(balance)}</strong><small>Saldo awal + masuk - keluar + koreksi</small></article></div>
    <div className="public-breakdown"><div className="section-head"><div><span className="eyebrow">Rangkuman kategori</span><h2>Rangkuman pemasukan</h2></div></div><div className="public-breakdown-row"><span>Iuran kebersihan</span><b>{money(cleanTotal)}</b></div><div className="public-breakdown-row"><span>Iuran kas RT</span><b>{money(kasTotal)}</b></div><div className="public-breakdown-row"><span>Iuran lainnya</span><b>{money(otherTotal)}</b></div><div className="public-breakdown-row"><span>Pemasukan lain</span><b>{money(otherIncomeTotal)}</b></div><div className="public-breakdown-row"><span>Total pengeluaran</span><b>{money(expense)}</b></div></div>
    <footer className="public-footer"><span>Kas Warga {communityIdentityLine}{communityLocationLine ? ` · ${communityLocationLine}` : ""}</span><span>Ringkasan agregat · {period}</span></footer>
  </section>;
}

// Memuat html2canvas hanya saat pengguna meminta ekspor JPG HD.
const loadHtml2Canvas = () =>
  new Promise((resolve, reject) => {
    if (typeof window !== "undefined" && typeof window.html2canvas === "function") {
      resolve(window.html2canvas);
      return;
    }

    const existingScript = document.querySelector("script[data-html2canvas-jpg]");
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.html2canvas), { once: true });
      existingScript.addEventListener("error", () => reject(new Error("Library ekspor JPG gagal dimuat.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
    script.async = true;
    script.dataset.html2canvasJpg = "true";
    script.onload = () => {
      if (typeof window.html2canvas === "function") resolve(window.html2canvas);
      else reject(new Error("Library ekspor JPG tidak tersedia."));
    };
    script.onerror = () => reject(new Error("Tidak dapat memuat library ekspor JPG. Periksa koneksi internet."));
    document.head.appendChild(script);
  });

// JPG dibuat dari konten Rekap Bulanan yang sama dengan PDF:
// periode, ringkasan, kategori iuran, dan tabel mengikuti filter aktif.
const exportRecapJpgHD = async (period) => {
  const html2canvas = await loadHtml2Canvas();
  const source = document.querySelector(".recap-page");
  if (!source) throw new Error("Area Rekap Bulanan tidak ditemukan.");

  const host = document.createElement("div");
  host.className = "recap-jpg-export-host";
  host.style.cssText = [
    "position:fixed",
    "left:-12000px",
    "top:0",
    "width:794px",
    "min-width:794px",
    "max-width:794px",
    "z-index:-1",
    "opacity:1",
    "pointer-events:none",
    "background:#ffffff",
    "overflow:visible"
  ].join(";");

  const clone = source.cloneNode(true);
  clone.classList.add("recap-jpg-capture");
  // Lebar area konten dibuat setara area cetak A4 (margin kiri/kanan 10 mm).
  // Margin atas/bawah diterapkan lagi pada setiap kanvas halaman di bawah.
  clone.style.cssText = "width:794px!important;min-width:794px!important;max-width:794px!important;margin:0!important;padding:0 24px!important;overflow:visible!important;background:#fff!important;box-sizing:border-box!important;";

  // PDF tidak menampilkan kontrol filter, tombol, maupun popup detail.
  clone.querySelectorAll(
    ".recap-actions, .recap-detail-toolbar, .payment-detail-backdrop, button, input, select, textarea"
  ).forEach((node) => node.remove());

  const printLikeStyle = document.createElement("style");
  printLikeStyle.textContent = `
    .recap-jpg-capture, .recap-jpg-capture * {
      box-sizing: border-box !important;
      font-family: Arial, Helvetica, sans-serif !important;
      animation: none !important;
      transition: none !important;
      text-shadow: none !important;
    }
    .recap-jpg-capture {
      display:block!important; width:794px!important; min-width:794px!important;
      max-width:794px!important; margin:0!important; padding:0 24px!important;
      color:#20352E!important; background:#FFFFFF!important; overflow:visible!important;
      font-size:9pt!important;
    }
    .recap-jpg-capture .recap-banner {
      display:block!important; min-height:0!important; height:auto!important;
      margin:0 0 8px!important; padding:10px 12px!important;
      color:#102A43!important; background:#EFF6FF!important;
      border:1px solid #BFDBFE!important; border-radius:7px!important;
      box-shadow:none!important;
    }
    .recap-jpg-capture .recap-banner h2 {
      margin:2px 0 4px!important; color:#102A43!important;
      font-size:17pt!important; line-height:1.2!important;
    }
    .recap-jpg-capture .recap-banner p {
      margin:2px 0 0!important; color:#475569!important; font-size:8.5pt!important;
    }
    .recap-jpg-capture .recap-banner .eyebrow {
      color:#245789!important; font-size:7pt!important; font-weight:700!important;
    }
    .recap-jpg-capture .community-report-identity {
      display:block!important; margin:4px 0 0!important; padding:0!important;
      color:#244563!important; font-size:8pt!important; font-weight:700!important;
      line-height:1.3!important; overflow-wrap:anywhere!important;
    }
    .recap-jpg-capture .recap-grid {
      display:grid!important; grid-template-columns:repeat(2,minmax(0,1fr))!important;
      align-items:start!important; gap:7px!important; margin:7px 0 8px!important;
    }
    .recap-jpg-capture .big-card {
      min-width:0!important; min-height:0!important; height:auto!important;
      margin:0!important; padding:8px 9px!important; color:#20352E!important;
      background:#FFFFFF!important; border:1px solid #DCE5EF!important;
      border-radius:6px!important; box-shadow:none!important;
      break-inside:avoid!important; page-break-inside:avoid!important;
    }
    .recap-jpg-capture .big-card strong {
      display:block!important; margin:2px 0!important; color:#102A43!important;
      font-size:13pt!important; line-height:1.2!important;
    }
    .recap-jpg-capture .big-card small,
    .recap-jpg-capture .big-card span { color:#52665D!important; font-size:7.5pt!important; }
    .recap-jpg-capture .bar { height:4px!important; margin:4px 0!important; background:#DBEAFE!important; }
    .recap-jpg-capture .bar i { background:#2563EB!important; }
    .recap-jpg-capture .recap-income-details { margin-top:6px!important; }
    .recap-jpg-capture .recap-income-details > div {
      display:flex!important; justify-content:space-between!important; gap:8px!important;
      padding:3px 0!important; font-size:7.5pt!important;
    }
    .recap-jpg-capture .section-head {
      display:flex!important; justify-content:space-between!important; align-items:end!important;
      gap:6px!important; margin:9px 0 5px!important; padding:0 0 4px!important;
      border-bottom:1px solid #DCE5EF!important;
    }
    .recap-jpg-capture .section-head h2 {
      margin:1px 0 3px!important; color:#102A43!important;
      font-size:10.5pt!important; line-height:1.25!important;
    }
    .recap-jpg-capture .eyebrow {
      color:#245789!important; font-size:7pt!important; font-weight:700!important;
    }
    .recap-jpg-capture .table-card {
      display:block!important; width:100%!important; min-width:0!important;
      max-width:100%!important; margin:0!important; padding:0!important;
      overflow:visible!important; background:#fff!important;
      border:1px solid #DCE5EF!important; border-radius:6px!important;
      box-shadow:none!important;
    }
    .recap-jpg-capture table {
      display:table!important; width:100%!important; min-width:0!important;
      max-width:100%!important; margin:0!important; border-collapse:collapse!important;
      table-layout:fixed!important; font-size:7pt!important; color:#263B33!important;
    }
    .recap-jpg-capture thead { display:table-header-group!important; }
    .recap-jpg-capture tbody { display:table-row-group!important; }
    .recap-jpg-capture tr { break-inside:avoid!important; page-break-inside:avoid!important; }
    .recap-jpg-capture th, .recap-jpg-capture td {
      padding:4px!important; line-height:1.25!important; white-space:normal!important;
      overflow-wrap:anywhere!important; word-break:normal!important; vertical-align:top!important;
      border-bottom:1px solid #E2EAE5!important;
    }
    .recap-jpg-capture th {
      color:#475569!important; background:#F1F5F9!important;
      font-size:6.5pt!important; font-weight:700!important;
    }
    .recap-jpg-capture tbody tr:nth-child(even) { background:#F8FBF9!important; }
    .recap-jpg-capture .status-paid, .recap-jpg-capture .status-unpaid,
    .recap-jpg-capture .block-tag {
      display:inline-block!important; padding:2px 4px!important; font-size:6.5pt!important;
      border-radius:4px!important;
    }
    .recap-jpg-capture .status-paid {
      color:#065F46!important; background:#E6F4ED!important; border:1px solid #C8E7D7!important;
    }
    .recap-jpg-capture .status-unpaid {
      color:#991B1B!important; background:#FEE2E2!important; border:1px solid #FECACA!important;
    }
    .recap-jpg-capture .block-tag {
      color:#173B65!important; background:#EFF6FF!important; border:1px solid #BFDBFE!important;
    }
    .recap-jpg-capture .empty-table { color:#64748B!important; }

    /* Kartu ringkasan JPG HD dibuat lebih ringkas. */
    .recap-jpg-capture .big-card {
      align-self:start!important; display:block!important; padding:7px 8px!important;
    }
    .recap-jpg-capture .big-card .eyebrow {
      display:block!important; margin:0 0 2px!important; line-height:1.15!important;
    }
    .recap-jpg-capture .big-card strong {
      margin:1px 0!important; line-height:1.12!important;
    }
    .recap-jpg-capture .big-card small {
      display:block!important; margin:0!important; line-height:1.15!important;
    }
    .recap-jpg-capture .bar { margin:3px 0!important; }
    .recap-jpg-capture .recap-income-details {
      margin:4px 0 0!important; padding-top:4px!important; gap:0!important; line-height:1.15!important;
    }
    .recap-jpg-capture .recap-income-details > div {
      min-height:0!important; padding:2px 0!important; line-height:1.15!important; font-size:7.2pt!important;
    }
    .recap-jpg-capture .recap-income-details span,
    .recap-jpg-capture .recap-income-details b {
      font-size:7.2pt!important; line-height:1.15!important;
    }
  `;

  host.appendChild(printLikeStyle);
  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const pageWidth = 2480;
    const pageHeight = 3508;
    const marginX = 118; // sekitar 10 mm pada 300 DPI
    const marginY = 118; // sekitar 10 mm pada 300 DPI
    const contentWidth = pageWidth - (marginX * 2);
    const pageContentHeight = pageHeight - (marginY * 2);
    const cssContentWidth = 794 - (24 * 2);
    const scale = contentWidth / cssContentWidth;
    const fullCanvas = await html2canvas(clone, {
      backgroundColor: "#FFFFFF",
      scale,
      width: 794,
      windowWidth: 794,
      scrollX: 0,
      scrollY: 0,
      useCORS: true,
      allowTaint: false,
      logging: false,
      imageTimeout: 15000
    });

    if (!fullCanvas.width || !fullCanvas.height) {
      throw new Error("Konten Rekap Bulanan tidak berhasil dirender.");
    }

    const pageCount = Math.ceil(fullCanvas.height / pageContentHeight);
    const slug = String(period || "semua-periode")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = pageWidth;
      pageCanvas.height = pageHeight;
      const context = pageCanvas.getContext("2d");
      context.fillStyle = "#FFFFFF";
      context.fillRect(0, 0, pageWidth, pageHeight);

      const sourceY = pageIndex * pageContentHeight;
      const sliceHeight = Math.min(pageContentHeight, fullCanvas.height - sourceY);
      context.drawImage(
        fullCanvas,
        0, sourceY, fullCanvas.width, sliceHeight,
        0, marginY, pageWidth, sliceHeight
      );

      const blob = await new Promise((resolve, reject) => {
        pageCanvas.toBlob(
          (result) => result ? resolve(result) : reject(new Error("Gagal membuat file JPG.")),
          "image/jpeg",
          0.95
        );
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `rekap-bulanan-${slug}${pageCount > 1 ? `-halaman-${pageIndex + 1}` : ""}-hd.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 15000);

      // Beri ruang agar browser memproses setiap unduhan untuk laporan multi-halaman.
      if (pageIndex < pageCount - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
      }
    }

    return pageCount;
  } finally {
    host.remove();
  }
};

function Recap({
  communityIdentityLine = "RT 26 / RW 04",
  communityLocationLine = "",
  entries,
  total,
  residents = [],
  recapSearch,
  setRecapSearch,
  startEditEntry,
  deleteEntry,
  openReceipt
}) { const [selectedRecapPayment, setSelectedRecapPayment] = useState(null);
const [isExportingJpg, setIsExportingJpg] = useState(false);
const [exportNotice, setExportNotice] = useState(null);
const [recapPeriod, setRecapPeriod] = useState(getPeriodeSekarang());

// Filter status iuran
const [recapStatusFilter, setRecapStatusFilter] = useState("lunas");
const [recapBlockFilter, setRecapBlockFilter] = useState("semua");

const monthEntries = sortPaymentEntries(
  entries.filter((e) => cocokPeriode(e, recapPeriod))
);

// Memeriksa apakah warga sudah membayar pada periode terpilih
const isResidentPaid = (resident) =>
  monthEntries.some((payment) => {
    const sameId =
      payment.residentId != null && resident.id != null &&
      String(payment.residentId) === String(resident.id);

    const paymentName = (payment.resident || "").trim().toLocaleLowerCase("id-ID");
    const residentName = (resident.name || "").trim().toLocaleLowerCase("id-ID");
    const sameName = Boolean(paymentName && residentName && paymentName === residentName);

    const paymentBlock = String(payment.block || "").trim().toLocaleLowerCase("id-ID");
    const residentBlock = String(resident.block || "").trim().toLocaleLowerCase("id-ID");
    const paymentSubBlock = String(payment.subBlock || "").trim().toLocaleLowerCase("id-ID");
    const residentSubBlock = String(resident.subBlock || "").trim().toLocaleLowerCase("id-ID");
    const sameAddress = Boolean(paymentBlock && residentBlock && paymentBlock === residentBlock &&
      paymentSubBlock && residentSubBlock && paymentSubBlock === residentSubBlock);

    return sameId || sameName || sameAddress;
  });

// Membuat daftar warga yang belum membayar
const unpaidRows = residents
  .filter((resident) => !isResidentPaid(resident))
  .map((resident) => ({
    id: `unpaid-${resident.id}`,
    residentId: resident.id,
    resident: resident.name,
    block: resident.block,
    subBlock: resident.subBlock,
    date: "-",
    period: recapPeriod,
    clean: null,
    kas: null,
    other: null,
    status: "Belum Lunas",
    isUnpaidPlaceholder: true,
  }));

// Menggabungkan data lunas dan belum lunas
const allRecapRows = [
  ...monthEntries.map((entry) => ({
    ...entry,
    status: "Lunas",
  })),
  ...unpaidRows,
];

// Filter nama warga
const searchedRows = allRecapRows.filter((entry) =>
  (entry.resident || "")
    .toLocaleLowerCase("id-ID")
    .includes(recapSearch.trim().toLocaleLowerCase("id-ID"))
);

// Filter status
const recapBlockOptions = [...new Set([
  ...residents.map((resident) => String(resident.block || "").trim().toUpperCase()),
  ...monthEntries.map((entry) => String(entry.block || "").trim().toUpperCase())
].filter(Boolean))].sort((a, b) => a.localeCompare(b, "id-ID", { numeric: true }));

const filteredEntries = searchedRows.filter((entry) => {
  const matchesStatus = recapStatusFilter === "semua" ||
    (recapStatusFilter === "lunas" && entry.status === "Lunas") ||
    (recapStatusFilter === "belum" && entry.status === "Belum Lunas");
  const matchesBlock = recapBlockFilter === "semua" ||
    String(entry.block || "").trim().toUpperCase() === recapBlockFilter;
  return matchesStatus && matchesBlock;
}); const periodTotal = monthEntries.reduce((sum, e) => sum + e.clean + e.kas + (e.other || 0), 0); const cleanTotal = monthEntries.reduce((sum, e) => sum + Number(e.clean || 0), 0); const kasTotal = monthEntries.reduce((sum, e) => sum + Number(e.kas || 0), 0); const otherTotal = monthEntries.reduce((sum, e) => sum + Number(e.other || 0), 0); const paidCount = new Set(monthEntries.map(e => e.residentId || e.resident || `${e.block}-${e.subBlock}`)).size; const paidPercent = residents.length ? Math.round((paidCount / residents.length) * 100) : 0;
const handleExportJpgHD = async () => {
  if (isExportingJpg) return;
  setIsExportingJpg(true);
  try {
    const pages = await exportRecapJpgHD(recapPeriod);
    setExportNotice({
      type: "success",
      title: "Export JPG HD berhasil",
      message: pages > 1
        ? `${pages} gambar A4 berhasil dibuat dan siap dibagikan.`
        : "Gambar JPG HD berhasil dibuat dan siap dibagikan."
    });
  } catch (error) {
    console.error("Gagal mengekspor Rekap Bulanan ke JPG HD:", error);
    setExportNotice({
      type: "error",
      title: "Export JPG HD belum berhasil",
      message: error?.message || "Silakan periksa koneksi internet dan coba kembali."
    });
  } finally {
    setIsExportingJpg(false);
  }
};
return <section className="content recap-page"><div className="recap-banner"><div><span className="eyebrow light">Laporan periode</span><h2>Rekap {recapPeriod}</h2><p>Ringkasan pemasukan kas warga.</p><small className="community-report-identity">{communityIdentityLine}{communityLocationLine ? ` · ${communityLocationLine}` : ""}</small></div><div className="recap-actions"><div className="recap-period-label"><span className="recap-period-title">Pilih bulan</span><ThemedDropdown className="recap-period-select" value={recapPeriod} onChange={setRecapPeriod} options={[{value:"Semua periode",label:"Semua periode"}, ...getDaftarPeriode().map(periode=>({value:periode,label:periode}))]} ariaLabel="Pilih bulan rekap" /></div><button className="outline-light" onClick={() => exportExcel(filteredEntries, recapPeriod, recapStatusFilter === "belum" ? "belum-lunas" : recapStatusFilter === "lunas" ? "lunas" : "semua-status", communityIdentityLine, communityLocationLine)}><FileText size={16} /> Ekspor Excel</button><button className="outline-light" onClick={() => window.print()}><FileText size={16} /> Ekspor PDF</button><button className="outline-light" type="button" onClick={handleExportJpgHD} disabled={isExportingJpg}><FileText size={16} /> {isExportingJpg ? "Menyiapkan JPG HD..." : "Ekspor JPG HD"}</button></div></div><div className="recap-grid">
  {/* Kartu total terkumpul */}
  <div className="big-card recap-total-card">
    <span className="eyebrow">Total terkumpul</span>
    <strong>{money(periodTotal)}</strong>

    <div className="bar">
      <i style={{ width: `${Math.min(paidPercent, 100)}%` }} />
    </div>

    <small>
      {residents.length
        ? `${paidPercent}% warga sudah membayar`
        : "Belum ada data warga"}
    </small>

    {/* Rincian iuran ukuran kecil */}
    <div className="recap-income-details">
      <div>
        <span>Iuran kebersihan</span>
        <b>{money(cleanTotal)}</b>
      </div>
      <div>
        <span>Iuran kas RT</span>
        <b>{money(kasTotal)}</b>
      </div>
      <div>
        <span>Iuran lainnya</span>
        <b>{money(otherTotal)}</b>
      </div>
    </div>
  </div>

  {/* Kartu warga sudah bayar */}
  <div className="big-card">
    <span className="eyebrow">Warga sudah bayar</span>
    <strong>{paidCount} / {residents.length}</strong>
    <small>
      {residents.length
        ? `${paidPercent}% tingkat pembayaran`
        : "Belum ada data warga"}
    </small>
  </div>
</div>
<div className="section-head recap-detail-head">
  <div>
    <span className="eyebrow">Per warga</span>
    <h2 className="recap-details-title">
      Rincian iuran · {recapPeriod}
    </h2>
  </div>

  <div className="recap-detail-toolbar">

    {/* Pencarian nama warga */}
    <div className="search recap-resident-search">
      <Search size={16} />
      <input
        placeholder="Cari nama warga..."
        value={recapSearch}
        onChange={e => setRecapSearch(e.target.value)}
      />
    </div>

    {/* Filter status pembayaran */}
    <ThemedDropdown
      className="recap-status-filter"
      value={recapStatusFilter}
      onChange={setRecapStatusFilter}
      ariaLabel="Filter status pembayaran"
      options={[
        { value: "semua", label: "Semua status" },
        { value: "lunas", label: "Lunas" },
        { value: "belum", label: "Belum lunas" }
      ]}
    />

    {/* Filter berdasarkan blok */}
    <ThemedDropdown
      className="recap-block-filter"
      value={recapBlockFilter}
      onChange={setRecapBlockFilter}
      ariaLabel="Filter blok warga"
      options={[
        { value: "semua", label: "Semua blok" },
        ...recapBlockOptions.map((blok) => ({ value: blok, label: `Blok ${blok}` }))
      ]}
    />

  </div>
</div>
<div className="recap-print-filters" aria-label="Filter rekap yang digunakan saat dicetak">
  <span><b>Status pembayaran:</b> {recapStatusFilter === "semua" ? "Semua status" : recapStatusFilter === "lunas" ? "Lunas" : "Belum lunas"}</span>
  <span><b>Blok:</b> {recapBlockFilter === "semua" ? "Semua blok" : `Blok ${recapBlockFilter}`}</span>
</div>
<div className="table-card recap-payment-card"><table className="recap-payment-table"><thead><tr><th>Tanggal</th><th>Nama warga</th><th>Periode</th><th>Blok</th><th>Kebersihan</th><th>Kas RT</th><th>Iuran lainnya</th><th>Total</th><th>Status</th></tr></thead><tbody>{filteredEntries.length ? (
  filteredEntries.map((e) => (
    <tr
      key={e.id}
      className={`recap-payment-row ${
        e.status === "Belum Lunas" ? "recap-unpaid-row" : ""
      }`}
      onClick={() => setSelectedRecapPayment(e)}
    >
      <td data-label="Tanggal">{e.date || "-"}</td>

      <td data-label="Nama warga">
        <b>{e.resident || "Nama belum diisi"}</b>
      </td>

      <td data-label="Periode">{e.period || recapPeriod}</td>

      <td data-label="Blok">
        <span className="block-tag">
          {e.subBlock || e.block || "-"}
        </span>
      </td>

      <td data-label="Kebersihan">{money(e.clean || 0)}</td>

      <td data-label="Kas RT">{money(e.kas || 0)}</td>

      <td data-label="Iuran lainnya">{money(e.other || 0)}</td>

      <td data-label="Total">
        <b>
          {money(
            Number(e.clean || 0) +
            Number(e.kas || 0) +
            Number(e.other || 0)
          )}
        </b>
      </td>

      <td data-label="Status">
  <span className={
    e.status === "Belum Lunas"
      ? "status-unpaid"
      : "status-paid"
  }>
    {e.status || "Lunas"}
  </span>
</td>
    </tr>
  ))
) : (
  <tr>
    <td colSpan="9" className="empty-table">
      Tidak ada data warga sesuai filter.
    </td>
  </tr>
)}</tbody></table></div>
{exportNotice && (
  <ModalPortal>
  <div className="recap-export-notice-backdrop" onMouseDown={(event) => {
    if (event.target === event.currentTarget) setExportNotice(null);
  }}>
    <section className="recap-export-notice" role="dialog" aria-modal="true" aria-labelledby="recap-export-notice-title">
      <div className={`recap-export-notice-icon ${exportNotice.type}`}>
        {exportNotice.type === "success" ? <Check size={25} strokeWidth={2.8} /> : <X size={24} strokeWidth={2.8} />}
      </div>
      <span className="eyebrow">Kas Warga · Rekap Bulanan</span>
      <h3 id="recap-export-notice-title">{exportNotice.title}</h3>
      <p>{exportNotice.message}</p>
      <button type="button" className="primary-btn" onClick={() => setExportNotice(null)}>Mengerti</button>
    </section>
  </div>
  </ModalPortal>
)}
{selectedRecapPayment && (() => {
  const payment = selectedRecapPayment;
  const isUnpaid = payment.status === "Belum Lunas" || payment.isUnpaidPlaceholder === true;
  const paymentTotal = Number(payment.clean || 0) + Number(payment.kas || 0) + Number(payment.other || 0);
  const resident = payment.resident || residents.find(r =>
    (payment.residentId != null && String(r.id) === String(payment.residentId)) ||
    (r.block === payment.block && r.subBlock === payment.subBlock)
  )?.name || "Nama belum diisi";
  return <ModalPortal>
    <div className="payment-detail-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedRecapPayment(null); }}>
    <section className="payment-detail-modal recap-payment-modal" role="dialog" aria-modal="true" aria-labelledby="recap-payment-title">
      <button type="button" className="payment-detail-close" aria-label="Tutup" onClick={() => setSelectedRecapPayment(null)}><X size={19}/></button>
      <span className="eyebrow">Rekap bulanan · Per warga</span>
      <h2 id="recap-payment-title">Rincian iuran</h2>
      <div className="payment-detail-person">
        <b>{resident}</b>
        <span>Blok {payment.subBlock || payment.block || "-"}</span>
      </div>
      <div className="payment-detail-lines">
        <div><span>Periode iuran</span><b>{payment.period || recapPeriod}</b></div>
        {isUnpaid ? (
          <div><span>Tanggal pembayaran</span><b>Belum ada pembayaran</b></div>
        ) : (
          <>
            <div><span>Tanggal pembayaran</span><b>{payment.date || "-"}</b></div>
            <div><span>Iuran kebersihan</span><b>{money(payment.clean || 0)}</b></div>
            <div><span>Iuran kas RT</span><b>{money(payment.kas || 0)}</b></div>
            <div><span>Iuran lainnya</span><b>{money(payment.other || 0)}</b></div>
          </>
        )}
        <div>
          <span>Status pembayaran</span>
          <b><span className={isUnpaid ? "status-unpaid" : "status-paid"}>{isUnpaid ? "Belum Lunas" : "Lunas"}</span></b>
        </div>
      </div>
      <div className="payment-detail-total">
        <span>{isUnpaid ? "Status tagihan" : "Total pembayaran"}</span>
        <strong>{isUnpaid ? "Belum dibayar" : money(paymentTotal)}</strong>
      </div>
      <div className="payment-detail-actions recap-payment-actions">

  <button
    type="button"
    className="cancel-btn"
    onClick={() => setSelectedRecapPayment(null)}
  >
    Tutup
  </button>

  {!isUnpaid && (
    <>
      <button
        type="button"
        className="receipt-action-btn"
        onClick={() => openReceipt("payment", payment)}
      >
        <Printer size={15} />
        Kuitansi
      </button>
      <button
        type="button"
        className="primary-btn"
        onClick={() => {
          setSelectedRecapPayment(null);
          startEditEntry(payment);
        }}
      >
        <Pencil size={15} />
        Edit
      </button>

      <button
        type="button"
        className="icon-btn delete"
        onClick={() => {
          setSelectedRecapPayment(null);
          deleteEntry(payment.id);
        }}
      >
        <Trash2 size={15} />
        Hapus
      </button>
    </>
  )}

</div>
    </section>
    </div>
  </ModalPortal>;
})()}
</section>; }
function Residents({ residents, residentName, setResidentName, residentBlock, setResidentBlock, residentSubBlock, setResidentSubBlock, addResident, editingResident, setEditingResident, startEditResident, deleteResident, residentSearch, setResidentSearch, residentFilter, setResidentFilter, residentSubFilter, setResidentSubFilter, communityIdentityLine = "RT 26 / RW 04", communityLocationLine = "" }) { const blocks = [...new Set(residents.map((r) => r.block).filter(Boolean))].sort(); const subBlocks = [...new Set(residents.map((r) => r.subBlock).filter(Boolean))].sort(); const query = residentSearch.trim().toLocaleLowerCase("id-ID"); const filteredResidents = residents.filter((r) => (residentFilter === "Semua blok" || r.block.toLocaleLowerCase("id-ID") === residentFilter.toLocaleLowerCase("id-ID")) && (residentSubFilter === "Semua sub blok" || (r.subBlock || "").toLocaleLowerCase("id-ID") === residentSubFilter.toLocaleLowerCase("id-ID")) && (r.name || "").toLocaleLowerCase("id-ID").includes(query)); return <section className="content narrow"><div className="resident-print-title">Daftar warga · {communityIdentityLine}{communityLocationLine ? ` · ${communityLocationLine}` : ""}</div><div className="section-head"><div><span className="eyebrow">Buku warga</span><h2>Daftar nama warga</h2><p className="subcopy">Kelola data yang muncul di menu input pembayaran.</p></div></div><form className="add-resident" onSubmit={addResident} noValidate><input placeholder="Nama lengkap warga" value={residentName} onChange={e => setResidentName(e.target.value)} /><input className="compact-field" value={residentBlock} onChange={e => setResidentBlock(e.target.value)} placeholder="Blok, contoh A" /><input className="compact-field" value={residentSubBlock} onChange={e => setResidentSubBlock(e.target.value)} placeholder="Sub blok, contoh A.01" /><button className="primary-btn" type="submit"><Plus size={18} /> {editingResident ? "Simpan perubahan" : "Tambah warga"}</button>{editingResident && <button className="cancel-btn" type="button" onClick={() => { setEditingResident(null); setResidentName(""); }}><X size={16} /> Batal</button>}</form><div className="resident-toolbar"><div className="search resident-search"><Search size={16} /><input placeholder="Cari nama warga..." value={residentSearch} onChange={e => setResidentSearch(e.target.value)} /></div><ThemedDropdown className="resident-filter resident-block-filter" value={residentFilter} onChange={(nextValue) => { setResidentFilter(nextValue); setResidentSubFilter("Semua sub blok"); }} ariaLabel="Filter berdasarkan blok" options={[{value:"Semua blok",label:"Semua blok"}, ...blocks.map(b=>({value:b,label:`Blok ${b}`}))]} /><ThemedDropdown className="resident-filter resident-subblock-filter" value={residentSubFilter} onChange={setResidentSubFilter} ariaLabel="Filter berdasarkan sub blok" options={[{value:"Semua sub blok",label:"Semua sub blok"}, ...subBlocks.filter(sb => residentFilter === "Semua blok" || sb.startsWith(residentFilter)).map(sb=>({value:sb,label:sb}))]} /><button type="button" className="print-btn" onClick={() => window.print()}><FileText size={15} /> Cetak daftar</button><span className="result-count">{filteredResidents.length} warga</span></div><div className="resident-grid">{filteredResidents.map(r => <div className="resident-card" key={r.id}><span className="resident-avatar">{r.name.split(" ").map(n => n[0]).join("").slice(0, 2)}</span><div><b>{r.name}</b><small>Blok {r.block} · Sub blok {r.subBlock || `${r.block}1`} · Rumah {r.house}</small></div><div className="resident-actions"><button className="icon-btn edit" title="Edit warga" onClick={() => startEditResident(r)}><Pencil size={15} /></button><button className="icon-btn delete" title="Hapus warga" onClick={() => deleteResident(r.id)}><Trash2 size={15} /></button></div></div>)}{filteredResidents.length === 0 && <div className="empty-residents">Tidak ada warga yang cocok.</div>}</div></section>; }

