require("dotenv").config();
const { Client, GatewayIntentBits, EmbedBuilder, Collection } = require("discord.js");
const { Pool } = require("pg");

// ════════════════════════════════════════════════
//  CẤU HÌNH
// ════════════════════════════════════════════════
const PREFIX = "-";
const ADMIN_ID = process.env.ADMIN_ID || "";

// ════════════════════════════════════════════════
//  DATABASE
// ════════════════════════════════════════════════
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
});

async function db(text, params) {
  const client = await pool.connect();
  try { return await client.query(text, params); }
  finally { client.release(); }
}

async function initDB() {
  await db(`CREATE TABLE IF NOT EXISTS players (
    user_id TEXT PRIMARY KEY, username TEXT NOT NULL,
    canh_gioi INT DEFAULT 0, exp BIGINT DEFAULT 0,
    hp BIGINT DEFAULT 100, hp_max BIGINT DEFAULT 100,
    atk BIGINT DEFAULT 10, def BIGINT DEFAULT 5,
    linh_thach BIGINT DEFAULT 0,
    linh_can TEXT DEFAULT 'moc', huyet_mach TEXT DEFAULT 'pham',
    cong_phap TEXT DEFAULT 'thap_huyen', nghe TEXT DEFAULT 'luyen_dan',
    tam_ma INT DEFAULT 100, dang_tu BOOLEAN DEFAULT FALSE,
    tu_bat_dau BIGINT DEFAULT 0, dong_phu TEXT DEFAULT NULL,
    bang_hoi TEXT DEFAULT NULL, vu_khi TEXT DEFAULT 'kiem_go',
    bao_boi TEXT[] DEFAULT '{}', bi_phap TEXT[] DEFAULT '{}',
    boss_cooldown JSONB DEFAULT '{}',
    pvp_wins INT DEFAULT 0, pvp_losses INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(), last_active TIMESTAMP DEFAULT NOW()
  )`);
  await db(`CREATE TABLE IF NOT EXISTS bang_hoi (
    id TEXT PRIMARY KEY, ten TEXT UNIQUE NOT NULL,
    chu_nhan TEXT NOT NULL, mo_ta TEXT DEFAULT '',
    thanh_vien TEXT[] DEFAULT '{}', linh_thach BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
  )`);
  console.log("✅ Database khởi tạo xong.");
}

// ════════════════════════════════════════════════
//  DỮ LIỆU: CẢNH GIỚI
// ════════════════════════════════════════════════
const CANH_GIOI = [
  { ten: "Phàm Nhân",         cap: 0,  exp_can: 0,          hp_base: 100,       atk_base: 10,      def_base: 5 },
  { ten: "Luyện Khí Tầng 1",  cap: 1,  exp_can: 100,        hp_base: 150,       atk_base: 15,      def_base: 8 },
  { ten: "Luyện Khí Tầng 2",  cap: 2,  exp_can: 250,        hp_base: 200,       atk_base: 20,      def_base: 12 },
  { ten: "Luyện Khí Tầng 3",  cap: 3,  exp_can: 500,        hp_base: 280,       atk_base: 28,      def_base: 16 },
  { ten: "Luyện Khí Tầng 4",  cap: 4,  exp_can: 900,        hp_base: 380,       atk_base: 38,      def_base: 22 },
  { ten: "Luyện Khí Tầng 5",  cap: 5,  exp_can: 1500,       hp_base: 500,       atk_base: 50,      def_base: 30 },
  { ten: "Luyện Khí Tầng 6",  cap: 6,  exp_can: 2400,       hp_base: 650,       atk_base: 65,      def_base: 40 },
  { ten: "Luyện Khí Tầng 7",  cap: 7,  exp_can: 3800,       hp_base: 830,       atk_base: 83,      def_base: 52 },
  { ten: "Luyện Khí Tầng 8",  cap: 8,  exp_can: 5800,       hp_base: 1050,      atk_base: 105,     def_base: 66 },
  { ten: "Luyện Khí Tầng 9",  cap: 9,  exp_can: 8500,       hp_base: 1300,      atk_base: 130,     def_base: 82 },
  { ten: "Trúc Cơ Sơ Kỳ",    cap: 10, exp_can: 13000,      hp_base: 2000,      atk_base: 200,     def_base: 120 },
  { ten: "Trúc Cơ Trung Kỳ", cap: 11, exp_can: 20000,      hp_base: 3000,      atk_base: 300,     def_base: 180 },
  { ten: "Trúc Cơ Hậu Kỳ",   cap: 12, exp_can: 30000,      hp_base: 4500,      atk_base: 450,     def_base: 270 },
  { ten: "Trúc Cơ Viên Mãn",  cap: 13, exp_can: 45000,      hp_base: 6500,      atk_base: 650,     def_base: 390 },
  { ten: "Kết Đan Sơ Kỳ",     cap: 14, exp_can: 70000,      hp_base: 10000,     atk_base: 1000,    def_base: 600 },
  { ten: "Kết Đan Trung Kỳ",  cap: 15, exp_can: 110000,     hp_base: 15000,     atk_base: 1500,    def_base: 900 },
  { ten: "Kết Đan Hậu Kỳ",    cap: 16, exp_can: 170000,     hp_base: 22000,     atk_base: 2200,    def_base: 1320 },
  { ten: "Kết Đan Viên Mãn",  cap: 17, exp_can: 260000,     hp_base: 32000,     atk_base: 3200,    def_base: 1920 },
  { ten: "Nguyên Anh Sơ Kỳ",  cap: 18, exp_can: 400000,     hp_base: 50000,     atk_base: 5000,    def_base: 3000 },
  { ten: "Nguyên Anh Trung Kỳ",cap:19, exp_can: 620000,     hp_base: 75000,     atk_base: 7500,    def_base: 4500 },
  { ten: "Nguyên Anh Hậu Kỳ", cap: 20, exp_can: 950000,     hp_base: 110000,    atk_base: 11000,   def_base: 6600 },
  { ten: "Nguyên Anh Viên Mãn",cap:21, exp_can: 1450000,    hp_base: 160000,    atk_base: 16000,   def_base: 9600 },
  { ten: "Hóa Thần Sơ Kỳ",    cap: 22, exp_can: 2200000,    hp_base: 250000,    atk_base: 25000,   def_base: 15000 },
  { ten: "Hóa Thần Trung Kỳ", cap: 23, exp_can: 3300000,    hp_base: 380000,    atk_base: 38000,   def_base: 22800 },
  { ten: "Hóa Thần Hậu Kỳ",   cap: 24, exp_can: 5000000,    hp_base: 560000,    atk_base: 56000,   def_base: 33600 },
  { ten: "Hóa Thần Viên Mãn",  cap: 25, exp_can: 7500000,    hp_base: 820000,    atk_base: 82000,   def_base: 49200 },
  { ten: "Luyện Hư Sơ Kỳ",    cap: 26, exp_can: 11000000,   hp_base: 1200000,   atk_base: 120000,  def_base: 72000 },
  { ten: "Luyện Hư Trung Kỳ", cap: 27, exp_can: 16500000,   hp_base: 1800000,   atk_base: 180000,  def_base: 108000 },
  { ten: "Luyện Hư Hậu Kỳ",   cap: 28, exp_can: 25000000,   hp_base: 2700000,   atk_base: 270000,  def_base: 162000 },
  { ten: "Luyện Hư Viên Mãn",  cap: 29, exp_can: 37000000,   hp_base: 4000000,   atk_base: 400000,  def_base: 240000 },
  { ten: "Hợp Thể Sơ Kỳ",     cap: 30, exp_can: 55000000,   hp_base: 6000000,   atk_base: 600000,  def_base: 360000 },
  { ten: "Hợp Thể Trung Kỳ",  cap: 31, exp_can: 82000000,   hp_base: 9000000,   atk_base: 900000,  def_base: 540000 },
  { ten: "Hợp Thể Hậu Kỳ",    cap: 32, exp_can: 120000000,  hp_base: 13500000,  atk_base: 1350000, def_base: 810000 },
  { ten: "Hợp Thể Viên Mãn",   cap: 33, exp_can: 180000000,  hp_base: 20000000,  atk_base: 2000000, def_base: 1200000 },
  { ten: "Đại Thừa Sơ Kỳ",    cap: 34, exp_can: 270000000,  hp_base: 30000000,  atk_base: 3000000, def_base: 1800000 },
  { ten: "Đại Thừa Trung Kỳ", cap: 35, exp_can: 400000000,  hp_base: 45000000,  atk_base: 4500000, def_base: 2700000 },
  { ten: "Đại Thừa Hậu Kỳ",   cap: 36, exp_can: 600000000,  hp_base: 67000000,  atk_base: 6700000, def_base: 4020000 },
  { ten: "Đại Thừa Viên Mãn",  cap: 37, exp_can: 900000000,  hp_base: 100000000, atk_base: 10000000,def_base: 6000000 },
  { ten: "Độ Kiếp Kỳ",         cap: 38, exp_can: 1400000000, hp_base: 200000000, atk_base: 20000000,def_base: 12000000 },
  { ten: "Tiên Nhân",          cap: 39, exp_can: 2500000000, hp_base: 500000000, atk_base: 50000000,def_base: 30000000 },
];

const LINH_CAN = {
  kim:     { ten: "Kim Linh Căn",    bonus_atk: 0.15, bonus_def: 0.1,  bonus_exp: 0.0,  emoji: "⚔️" },
  moc:     { ten: "Mộc Linh Căn",    bonus_atk: 0.05, bonus_def: 0.05, bonus_exp: 0.2,  emoji: "🌿" },
  thuy:    { ten: "Thủy Linh Căn",   bonus_atk: 0.05, bonus_def: 0.15, bonus_exp: 0.1,  emoji: "💧" },
  hoa:     { ten: "Hỏa Linh Căn",    bonus_atk: 0.25, bonus_def: -0.05,bonus_exp: 0.05, emoji: "🔥" },
  tho:     { ten: "Thổ Linh Căn",    bonus_atk: 0.0,  bonus_def: 0.25, bonus_exp: 0.05, emoji: "🪨" },
  hon_don: { ten: "Hỗn Độn Linh Căn",bonus_atk: 0.2,  bonus_def: 0.2,  bonus_exp: 0.15, emoji: "🌀" },
  am:      { ten: "Âm Linh Căn",     bonus_atk: 0.1,  bonus_def: 0.05, bonus_exp: 0.12, emoji: "🌑" },
  duong:   { ten: "Dương Linh Căn",  bonus_atk: 0.12, bonus_def: 0.08, bonus_exp: 0.1,  emoji: "☀️" },
  thunder: { ten: "Lôi Linh Căn",    bonus_atk: 0.3,  bonus_def: -0.1, bonus_exp: 0.0,  emoji: "⚡" },
  phong:   { ten: "Phong Linh Căn",  bonus_atk: 0.08, bonus_def: 0.0,  bonus_exp: 0.25, emoji: "🌪️" },
};

const HUYET_MACH = {
  pham:  { ten: "Phàm Huyết", multiplier: 1.0, emoji: "⚪", rate: 50 },
  linh:  { ten: "Linh Huyết", multiplier: 1.3, emoji: "🟢", rate: 30 },
  than:  { ten: "Thần Huyết", multiplier: 1.7, emoji: "🔵", rate: 15 },
  thanh: { ten: "Thánh Huyết",multiplier: 2.2, emoji: "🟣", rate: 4  },
  tien:  { ten: "Tiên Huyết", multiplier: 3.0, emoji: "🟡", rate: 1  },
};

const CONG_PHAP = [
  { id: "thap_huyen",  ten: "Thập Huyền Công Pháp",      loai: "trung", exp_bonus: 0.1,  atk_bonus: 0.1,  def_bonus: 0.0,  mo_ta: "Công pháp cơ bản, tăng EXP và ATK." },
  { id: "thien_long",  ten: "Thiên Long Quyết",           loai: "cao",   exp_bonus: 0.05, atk_bonus: 0.25, def_bonus: 0.05, mo_ta: "Quyết pháp của Thiên Long Tông." },
  { id: "van_thuy",    ten: "Vạn Thủy Tâm Kinh",         loai: "cao",   exp_bonus: 0.15, atk_bonus: 0.05, def_bonus: 0.2,  mo_ta: "Tâm kinh huyền diệu, tăng phòng thủ và tu tốc." },
  { id: "ma_dao",      ten: "Huyết Ma Đại Pháp",         loai: "ma",    exp_bonus: 0.2,  atk_bonus: 0.3,  def_bonus: -0.1, mo_ta: "⚠️ Ma đạo công pháp, uy lực khổng lồ, tổn hao tâm tính." },
  { id: "hon_don_kinh",ten: "Hỗn Độn Thiên Địa Kinh",   loai: "tien",  exp_bonus: 0.25, atk_bonus: 0.25, def_bonus: 0.25, mo_ta: "🌀 Cổ kinh toàn diện vô song." },
  { id: "ngu_hanh",    ten: "Ngũ Hành Chân Kinh",        loai: "trung", exp_bonus: 0.12, atk_bonus: 0.12, def_bonus: 0.12, mo_ta: "Chân kinh ngũ hành, cân bằng hoàn hảo." },
  { id: "am_duong",    ten: "Âm Dương Hợp Nhất Quyết",  loai: "cao",   exp_bonus: 0.18, atk_bonus: 0.18, def_bonus: 0.1,  mo_ta: "Quyết pháp dung hợp âm dương." },
  { id: "diet_tien",   ten: "Diệt Tiên Kiếm Kinh",      loai: "tien",  exp_bonus: 0.1,  atk_bonus: 0.4,  def_bonus: -0.05,mo_ta: "🗡️ Kinh pháp kiếm đạo tột đỉnh." },
];

const BI_PHAP = [
  { id: "hoa_long_phong",         ten: "Hỏa Long Phong",          loai: "tan_cong",  sat_thuong_pct: 2.5, hoi_chieu: 3, mo_ta: "Triệu hoán hỏa long thiêu đốt kẻ địch. 250% ATK." },
  { id: "bang_vu",                ten: "Băng Vũ Thiên Hoa",       loai: "tan_cong",  sat_thuong_pct: 2.0, hoi_chieu: 2, mo_ta: "Mưa băng từ trời rơi xuống. 200% ATK." },
  { id: "than_loi",               ten: "Thần Lôi Kiếm Trận",     loai: "tan_cong",  sat_thuong_pct: 3.0, hoi_chieu: 4, mo_ta: "⚡ Sét thần chém xuống. 300% ATK." },
  { id: "kim_than",               ten: "Kim Thân Pháp Tướng",    loai: "phong_thu", giam_dame_pct: 0.5,  hoi_chieu: 3, mo_ta: "Kim thân bất hoại, giảm 50% sát thương nhận vào." },
  { id: "hoi_phuc",               ten: "Linh Mộc Hồi Xuân",      loai: "hoi_phuc",  heal_pct: 0.4,       hoi_chieu: 3, mo_ta: "Hồi phục 40% HP tối đa." },
  { id: "tam_hoa",                ten: "Tam Hoa Tụ Đỉnh",        loai: "tan_cong",  sat_thuong_pct: 3.5, hoi_chieu: 5, mo_ta: "🌸 Đỉnh pháp tam hoa, sát thương 350% ATK." },
  { id: "huyet_sat",              ten: "Huyết Sát Đại Phong",    loai: "ma_dao",    sat_thuong_pct: 4.0, hoi_chieu: 6, tieu_hao_hp_pct: 0.1, mo_ta: "☠️ Ma pháp, tiêu hao 10% HP. 400% ATK." },
  { id: "thien_ha_de_nhat_kiem",  ten: "Thiên Hạ Đệ Nhất Kiếm", loai: "tan_cong",  sat_thuong_pct: 5.0, hoi_chieu: 7, mo_ta: "🗡️ Kiếm pháp vô song, sát thương 500% ATK." },
];

const VU_KHI = [
  { id: "kiem_go",       ten: "Kiếm Gỗ",           cap: 0,  atk: 5,     gia: 0,       mo_ta: "Kiếm gỗ thô sơ." },
  { id: "kiem_sat",      ten: "Kiếm Sắt",           cap: 1,  atk: 25,    gia: 100,     mo_ta: "Kiếm sắt thông thường." },
  { id: "kiem_dong",     ten: "Kiếm Đồng",          cap: 3,  atk: 80,    gia: 500,     mo_ta: "Kiếm đồng chắc chắn." },
  { id: "linh_kiem",     ten: "Linh Kiếm",          cap: 5,  atk: 200,   gia: 2000,    hieu_ung: "10% crit x2",            mo_ta: "✨ Kiếm linh tỏa sáng." },
  { id: "linh_thuong",   ten: "Linh Thương",        cap: 6,  atk: 280,   gia: 3000,    hieu_ung: "+10% tốc độ đánh",       mo_ta: "Thương linh nhanh nhẹn." },
  { id: "nhu_y_con",     ten: "Như Ý Côn",          cap: 8,  atk: 400,   gia: 5000,    hieu_ung: "+20% DEF",               mo_ta: "Côn pháp linh hoạt." },
  { id: "tien_kiem",     ten: "Tiên Kiếm",          cap: 10, atk: 800,   gia: 10000,   hieu_ung: "15% crit x2.5",          mo_ta: "⚔️ Tiên kiếm uy lực cường đại." },
  { id: "than_cung",     ten: "Thần Cung",          cap: 20, atk: 8000,  gia: 200000,  hieu_ung: "Xuyên giáp 30%",         mo_ta: "🏹 Thần cung bắn xuyên mây." },
  { id: "than_kiem",     ten: "Thần Kiếm",          cap: 18, atk: 5000,  gia: 100000,  hieu_ung: "20% crit x3",            mo_ta: "🌟 Thần khí uy áp bốn phương." },
  { id: "hong_mong_kiem",ten: "Hồng Mông Thần Kiếm",cap: 30, atk: 50000, gia: 1000000, hieu_ung: "25% crit x4",            mo_ta: "🌌 Thần kiếm khai thiên lập địa." },
];

const BAO_BOI = [
  { id: "linh_thai",     ten: "Linh Thái Bình",    cap: 0,  atk: 0,    def: 20,   gia: 200,     mo_ta: "Bình linh phòng thủ." },
  { id: "loi_hoa_cau",   ten: "Lôi Hỏa Cầu",      cap: 3,  atk: 100,  def: 0,    gia: 1500,    hieu_ung: "20% gây thêm 50% sát thương", mo_ta: "⚡🔥 Cầu lôi hỏa nổ mạnh." },
  { id: "ho_than_kinh",  ten: "Hộ Thân Kính",      cap: 5,  atk: 0,    def: 150,  gia: 3000,    hieu_ung: "30% né tránh",                mo_ta: "Kính hộ thân huyền diệu." },
  { id: "van_bao_tui",   ten: "Vạn Bảo Túi",       cap: 0,  atk: 0,    def: 0,    gia: 500,     hieu_ung: "+5 ô kho",                    mo_ta: "Túi trữ vật tiện lợi." },
  { id: "tien_phu",      ten: "Tiên Phủ",           cap: 10, atk: 0,    def: 500,  gia: 20000,   hieu_ung: "Mỗi lượt hồi 2% HP",         mo_ta: "Phủ linh tự hồi HP." },
  { id: "kien_long_giap",ten: "Kiên Long Giáp",    cap: 15, atk: 0,    def: 2000, gia: 80000,   hieu_ung: "Giảm 20% sát thương",         mo_ta: "🐉 Giáp vảy rồng bất hoại." },
  { id: "hong_mong_chu", ten: "Hồng Mông Huyền Chu",cap:30, atk: 5000, def: 5000, gia: 2000000, hieu_ung: "Hấp thụ 30% sát thương→HP",   mo_ta: "🌌 Châu báu khai thiên vô giá." },
];

const NGHE = {
  luyen_dan:  { ten: "Luyện Đan Sư",  emoji: "⚗️", mo_ta: "Luyện chế đan dược.",       bonus: { exp_bonus: 0.1 } },
  luyen_khi:  { ten: "Luyện Khí Sư",  emoji: "🔧", mo_ta: "Rèn luyện vũ khí bảo bối.", bonus: { atk_bonus: 0.05 } },
  phu_luc:    { ten: "Phù Lục Sư",    emoji: "📜", mo_ta: "Vẽ phù lục tăng năng lực.", bonus: { def_bonus: 0.1 } },
  an_sat:     { ten: "Ám Sát Giả",    emoji: "🗡️", mo_ta: "Tăng crit và né tránh.",    bonus: { crit_bonus: 0.15 } },
  phong_thuy: { ten: "Phong Thủy Sư", emoji: "🧭", mo_ta: "Tăng may mắn và drop.",     bonus: { drop_bonus: 0.15 } },
};

const TAM_MA = {
  nhan_dao: { ten: "Nhân Đạo", emoji: "😇", mo_ta: "+15% EXP, +10% DEF." },
  trung_dung:{ ten: "Trung Dung",emoji: "😐", mo_ta: "Không có hiệu ứng đặc biệt." },
  ma_dao:   { ten: "Ma Đạo",   emoji: "😈", mo_ta: "+20% ATK, -10% DEF." },
  ac_ma:    { ten: "Ác Ma",    emoji: "👿", mo_ta: "+35% ATK, -20% DEF." },
};

const BOSS_LIST = [
  { id: "ma_thu",    ten: "Ma Thú Rừng Tối",    emoji: "🐺", yeu_cau_cap: 1,  hp: 500,     atk: 30,    def: 10,   exp: 200,    linh_thach: 50,     cooldown: 60,   mo_ta: "Ma thú hung hãn." },
  { id: "thach_than",ten: "Thạch Quỷ",           emoji: "🪨", yeu_cau_cap: 3,  hp: 2000,    atk: 80,    def: 40,   exp: 800,    linh_thach: 200,    cooldown: 120,  mo_ta: "Quỷ đá cổ đại." },
  { id: "linh_xa",   ten: "Linh Xà Vương",      emoji: "🐍", yeu_cau_cap: 6,  hp: 8000,    atk: 200,   def: 100,  exp: 3000,   linh_thach: 800,    cooldown: 180,  mo_ta: "Linh xà ngàn năm tu hành." },
  { id: "ma_long",   ten: "Ma Long Thiên Hỏa",  emoji: "🐉", yeu_cau_cap: 10, hp: 30000,   atk: 600,   def: 300,  exp: 15000,  linh_thach: 5000,   cooldown: 240,  mo_ta: "Rồng ma vùng núi lửa." },
  { id: "tien_vuong",ten: "Tiên Vương Cổ Mộ",   emoji: "👑", yeu_cau_cap: 18, hp: 200000,  atk: 5000,  def: 2000, exp: 100000, linh_thach: 30000,  cooldown: 360,  mo_ta: "Linh hồn Tiên Vương cổ đại." },
  { id: "hon_don_thu",ten:"Hỗn Độn Thú",         emoji: "🌀", yeu_cau_cap: 30, hp: 5000000, atk: 100000,def: 50000,exp: 5000000,linh_thach: 500000, cooldown: 1440, mo_ta: "🌌 Thần thú khai thiên." },
];

const DONG_PHU = [
  { id: "linh_son_dong",  ten: "Linh Sơn Động",      emoji: "🏔️", yeu_cau_cap: 1,  exp_bonus: 0.2, atk_bonus: 0.0, def_bonus: 0.0, gia_thue: 1000,   mo_ta: "Tăng 20% tốc độ tu luyện." },
  { id: "hoa_van_dong",   ten: "Hỏa Vân Động",       emoji: "🌋", yeu_cau_cap: 10, exp_bonus: 0.1, atk_bonus: 0.3, def_bonus: 0.0, gia_thue: 10000,  mo_ta: "Tăng 30% ATK." },
  { id: "bang_phong_dong",ten: "Băng Phong Động",    emoji: "❄️", yeu_cau_cap: 10, exp_bonus: 0.1, atk_bonus: 0.0, def_bonus: 0.3, gia_thue: 10000,  mo_ta: "Tăng 30% DEF." },
  { id: "tien_canh_dong", ten: "Tiên Cảnh Động Phủ", emoji: "🌸", yeu_cau_cap: 20, exp_bonus: 0.4, atk_bonus: 0.2, def_bonus: 0.2, gia_thue: 100000, mo_ta: "Toàn diện nâng cao chỉ số." },
];

const TRUYEN_THUA_LIST = [
  { id: "thien_long_truyen", ten: "Thiên Long Truyền Thừa", yeu_cau_cap: 14, cong_phap: "thien_long", bi_phap: "hoa_long_phong", linh_thach: 50000,  emoji: "🐉", tam_ma_penalty: 0,  mo_ta: "Kế thừa bí kíp Thiên Long Tông." },
  { id: "van_thuy_truyen",   ten: "Vạn Thủy Truyền Thừa",  yeu_cau_cap: 14, cong_phap: "van_thuy",   bi_phap: "bang_vu",        linh_thach: 50000,  emoji: "💧", tam_ma_penalty: 0,  mo_ta: "Kế thừa bí kíp Thủy Tông." },
  { id: "ma_dao_truyen",     ten: "Ma Đạo Truyền Thừa",    yeu_cau_cap: 18, cong_phap: "ma_dao",     bi_phap: "huyet_sat",      linh_thach: 80000,  emoji: "😈", tam_ma_penalty: 30, mo_ta: "⚠️ Di pháp Ma Tông. Tâm ma -30." },
  { id: "hon_don_truyen",    ten: "Hỗn Độn Cổ Truyền",     yeu_cau_cap: 30, cong_phap: "hon_don_kinh",bi_phap: "tam_hoa",       linh_thach: 500000, emoji: "🌀", tam_ma_penalty: 0,  mo_ta: "🌌 Di bảo khai thiên lập địa." },
  { id: "kiem_dao_truyen",   ten: "Kiếm Đạo Truyền Thừa",  yeu_cau_cap: 22, cong_phap: "diet_tien",  bi_phap: "thien_ha_de_nhat_kiem", linh_thach: 200000, emoji: "🗡️", tam_ma_penalty: 0, mo_ta: "🗡️ Kiếm Thánh di pháp." },
];

const GOI_DONATE = [
  { id: "goi_1", ten: "Gói Linh Thạch Nhỏ",  emoji: "💠", mo_ta: "10,000 Linh Thạch",                                           linh_thach: 10000,  gia_vnd: "5,000 VNĐ",  bonus: null },
  { id: "goi_2", ten: "Gói Linh Thạch Vừa",  emoji: "💎", mo_ta: "30,000 Linh Thạch",                                           linh_thach: 30000,  gia_vnd: "10,000 VNĐ", bonus: null },
  { id: "goi_3", ten: "Gói Linh Thạch Lớn",  emoji: "🌟", mo_ta: "100,000 Linh Thạch + 3 lần chuyển hóa huyết mạch may mắn",  linh_thach: 100000, gia_vnd: "20,000 VNĐ", bonus: "chuyen_hoa_x3" },
  { id: "goi_4", ten: "Gói Đại Gia",         emoji: "👑", mo_ta: "500,000 Linh Thạch + Tiên Kiếm + 3 lần chuyển hóa",          linh_thach: 500000, gia_vnd: "50,000 VNĐ", bonus: "tien_kiem+chuyen_hoa_x3" },
];

const CP_GIA = { thap_huyen: 0, ngu_hanh: 5000, thien_long: 20000, van_thuy: 20000, am_duong: 50000, ma_dao: 30000, hon_don_kinh: 500000, diet_tien: 300000 };
const BP_GIA = { hoa_long_phong: 5000, bang_vu: 5000, than_loi: 20000, kim_than: 15000, hoi_phuc: 8000, tam_hoa: 50000, huyet_sat: 30000, thien_ha_de_nhat_kiem: 500000 };

// ════════════════════════════════════════════════
//  HELPER FUNCTIONS
// ════════════════════════════════════════════════
const fmt = (n) => { n = Number(n); if (n >= 1e9) return (n/1e9).toFixed(2)+"tỷ"; if (n >= 1e6) return (n/1e6).toFixed(2)+"triệu"; if (n >= 1e3) return (n/1e3).toFixed(1)+"k"; return n.toString(); };
const getCG = (cap) => CANH_GIOI[cap] || CANH_GIOI[CANH_GIOI.length - 1];
const pBar = (pct) => { const f = Math.floor(pct/10); return "█".repeat(f)+"░".repeat(10-f); };
const fTime = (s) => { const h=Math.floor(s/3600), m=Math.floor((s%3600)/60), sec=s%60; return h>0?`${h}h ${m}m ${sec}s`:m>0?`${m}m ${sec}s`:`${sec}s`; };
const embedClr = (cap) => cap>=38?0xFFD700:cap>=30?0x9B59B6:cap>=22?0xE74C3C:cap>=14?0x3498DB:cap>=10?0x2ECC71:0x95A5A6;

function tinhCS(p) {
  const cg = getCG(p.canh_gioi);
  const lc = LINH_CAN[p.linh_can] || LINH_CAN.moc;
  const hm = HUYET_MACH[p.huyet_mach] || HUYET_MACH.pham;
  const cp = CONG_PHAP.find(c => c.id === p.cong_phap) || CONG_PHAP[0];
  const ng = NGHE[p.nghe];
  const tm = p.tam_ma || 100;
  let ta=1, td=1, te=1;
  if (tm >= 80)       { te=1.15; td=1.10; }
  else if (tm < 0)    { ta=1.35; td=0.80; }
  else if (tm < 40)   { ta=1.20; td=0.90; }
  return {
    atk: Math.floor(cg.atk_base * hm.multiplier * (1+lc.bonus_atk) * (1+cp.atk_bonus) * ta * (ng?.bonus?.atk_bonus?1+ng.bonus.atk_bonus:1)),
    def: Math.floor(cg.def_base * hm.multiplier * (1+lc.bonus_def) * (1+cp.def_bonus) * td * (ng?.bonus?.def_bonus?1+ng.bonus.def_bonus:1)),
    hp_max: Math.floor(cg.hp_base * hm.multiplier),
    exp_rate: (1+lc.bonus_exp)*(1+cp.exp_bonus)*te*(ng?.bonus?.exp_bonus?1+ng.bonus.exp_bonus:1),
  };
}

function getTamMa(v) { if (v>=80) return TAM_MA.nhan_dao; if (v>=40) return TAM_MA.trung_dung; if (v>=0) return TAM_MA.ma_dao; return TAM_MA.ac_ma; }

function randomHM() {
  const r = Math.random()*100; let c=0;
  for (const [k,v] of Object.entries(HUYET_MACH)) { c+=v.rate; if (r<c) return k; }
  return "pham";
}

function randomLC() { const k=Object.keys(LINH_CAN); return k[Math.floor(Math.random()*k.length)]; }
function calcEXP(p, giay) { return Math.floor(2 * tinhCS(p).exp_rate * giay); }

function linhCanMoTa(k) {
  return { kim:"Thiên về chinh phạt, ATK và DEF vượt trội.", moc:"Tu luyện nhanh hơn người, tiến triển bền vững.", thuy:"Dẻo dai bất khuất, DEF và EXP ổn định.", hoa:"Bùng nổ sát thương, ATK cực cao!", tho:"Phòng thủ kiên cố, khó bị tiêu diệt.", hon_don:"🌀 Thiên tư cực hiếm, toàn diện vượt trội!", am:"Huyền bí khó lường, thích hợp ma đạo.", duong:"Rực rỡ như mặt trời, soi đường tu tiên.", thunder:"⚡ Sấm sét bùng nổ, ATK cực cao!", phong:"Linh hoạt tựa gió, tu luyện nhanh nhất." }[k] || "Linh căn kỳ đặc.";
}

// ════════════════════════════════════════════════
//  COMMANDS
// ════════════════════════════════════════════════
const COMMANDS = new Map();
function reg(name, aliases, fn) { COMMANDS.set(name, fn); aliases.forEach(a => COMMANDS.set(a, fn)); }

// ── bat_dau ──────────────────────────────────────
reg("bat_dau", ["batdau","bd","start"], async (msg, args) => {
  const uid = msg.author.id, uname = msg.author.username;
  const ex = await db("SELECT user_id FROM players WHERE user_id=$1",[uid]);
  if (ex.rows.length) return msg.reply("⚠️ Thiên tư đã được khai mở rồi! Mỗi người chỉ **1 lần duy nhất**.\nDùng `-thong_tin` để xem trạng thái.");
  const lc_key = randomLC(), hm_key = randomHM();
  const lc = LINH_CAN[lc_key], hm = HUYET_MACH[hm_key];
  await db("INSERT INTO players (user_id,username,linh_can,huyet_mach,hp,hp_max) VALUES($1,$2,$3,$4,100,100)",[uid,uname,lc_key,hm_key]);
  return msg.reply({ embeds:[new EmbedBuilder().setTitle("🌌 Khai Mở Thiên Tư — Bắt Đầu Tu Tiên!").setColor(0x00FF88).setDescription(
    `Trời đất khai mở, linh khí quy tụ...\n**${uname}** đã bước vào con đường tu tiên!\n\n━━━━━━━━━━━━━━━━━━━━\n**${lc.emoji} Linh Căn: ${lc.ten}**\n> ${linhCanMoTa(lc_key)}\n\n**${hm.emoji} Huyết Mạch: ${hm.ten}**\n> Nhân toàn bộ chỉ số x**${hm.multiplier}**\n\n━━━━━━━━━━━━━━━━━━━━\n⚠️ **Linh căn và huyết mạch là thiên mệnh — không thể thay đổi!**\n\n**📌 Bước tiếp theo:**\n› \`-tu_luyen bat_dau\` — Bắt đầu tu luyện\n› \`-thong_tin\` — Xem trạng thái\n› \`-huong_dan\` — Xem tất cả lệnh`
  ).setFooter({text:"Hành trình vạn dặm bắt đầu từ một bước • Tu Tiên Bot"})] });
});

// ── thong_tin ─────────────────────────────────────
reg("thong_tin", ["tt","info","profile"], async (msg, args) => {
  const target = msg.mentions.users.first() || msg.author;
  const r = await db("SELECT * FROM players WHERE user_id=$1",[target.id]);
  if (!r.rows.length) return msg.reply(`❌ **${target.username}** chưa bắt đầu tu tiên! Dùng \`-bat_dau\`.`);
  const p = r.rows[0];
  const cg = getCG(p.canh_gioi), next = CANH_GIOI[p.canh_gioi+1];
  const lc = LINH_CAN[p.linh_can], hm = HUYET_MACH[p.huyet_mach];
  const cp = CONG_PHAP.find(c=>c.id===p.cong_phap)||CONG_PHAP[0], ng = NGHE[p.nghe];
  const tm = getTamMa(p.tam_ma), cs = tinhCS(p);
  const vk = VU_KHI.find(v=>v.id===p.vu_khi);
  const exp = Number(p.exp), exp_can = next?next.exp_can:Infinity;
  const pct = next?Math.min(100,Math.floor(exp/exp_can*100)):100;
  let tu_str=""; if(p.dang_tu){const el=Math.floor((Date.now()-Number(p.tu_bat_dau))/1000); tu_str=`\n⏱️ **Đang tu luyện:** ${fTime(el)}`;}
  return msg.reply({embeds:[new EmbedBuilder()
    .setTitle(`${cg.ten} — ${target.username}`).setColor(embedClr(p.canh_gioi)).setThumbnail(target.displayAvatarURL())
    .addFields(
      {name:"📊 Cảnh Giới & EXP",    value:`**${cg.ten}** (Tầng ${p.canh_gioi})\n${pBar(pct)} ${pct}%\n${fmt(exp)} / ${next?fmt(exp_can):"MAX"} EXP${tu_str}`,inline:false},
      {name:"⚔️ Chiến Lực",           value:`❤️ HP: **${fmt(p.hp)}/${fmt(cs.hp_max)}**\n⚔️ ATK: **${fmt(cs.atk)}**\n🛡️ DEF: **${fmt(cs.def)}**`,inline:true},
      {name:"🌟 Thiên Tư",            value:`${lc.emoji} **${lc.ten}**\n${hm.emoji} **${hm.ten}**\n${tm.emoji} **${tm.ten}** (${p.tam_ma})`,inline:true},
      {name:"📖 Tu Luyện",            value:`**${cp.ten}**\n${ng.emoji} ${ng.ten}\n🗡️ ${vk?vk.ten:"Không có"}`,inline:true},
      {name:"💎 Tài Sản",             value:`💠 **${fmt(p.linh_thach)}**\n⚔️ ${p.pvp_wins}W/${p.pvp_losses}L\n🏠 ${p.dong_phu||"Không có"}`,inline:true},
      {name:"🏯 Bang Hội",            value:p.bang_hoi?`**${p.bang_hoi}**`:"Chưa gia nhập",inline:true},
    ).setFooter({text:`Bí Pháp: ${p.bi_phap?.length||0}/8 | Bảo Bối: ${p.bao_boi?.length||0}/8`})
  ]});
});

// ── tu_luyen ──────────────────────────────────────
reg("tu_luyen", ["tl","tu"], async (msg, args) => {
  const uid = msg.author.id, hd = (args[0]||"thu_thap").toLowerCase();
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  const p = r.rows[0];

  if (hd==="bat_dau"||hd==="bd") {
    if (p.dang_tu) return msg.reply("⚠️ Đang tu luyện rồi! Dùng `-tu_luyen thu_thap` để nhận EXP.");
    await db("UPDATE players SET dang_tu=TRUE,tu_bat_dau=$1 WHERE user_id=$2",[Date.now(),uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle("🧘 Bắt Đầu Tu Luyện").setColor(0x00BFFF).setDescription(`**${msg.author.username}** đã vào thiền định tu luyện.\nEXP tích lũy theo thời gian thực, không cần online!\nDùng \`-tu_luyen thu_thap\` bất kỳ lúc nào.`)]});
  }

  if (hd==="dung"||hd==="stop") {
    if (!p.dang_tu) return msg.reply("⚠️ Chưa bắt đầu tu luyện!");
    const giay = Math.floor((Date.now()-Number(p.tu_bat_dau))/1000);
    const exp_nhan = calcEXP(p, giay);
    await db("UPDATE players SET dang_tu=FALSE,exp=$1 WHERE user_id=$2",[Number(p.exp)+exp_nhan,uid]);
    return msg.reply(`🛑 Dừng tu luyện. Nhận **+${fmt(exp_nhan)} EXP** trong ${fTime(giay)}.`);
  }

  // thu_thap
  if (!p.dang_tu) return msg.reply("⚠️ Chưa tu luyện! Dùng `-tu_luyen bat_dau`.");
  const giay = Math.floor((Date.now()-Number(p.tu_bat_dau))/1000);
  if (giay<60) return msg.reply(`⏳ Cần ít nhất 1 phút. Còn **${60-giay}s**.`);
  const exp_nhan = calcEXP(p, giay);
  let new_exp = Number(p.exp)+exp_nhan, new_cap = p.canh_gioi, dp=[];
  while (true) { const nx=CANH_GIOI[new_cap+1]; if(!nx||new_exp<nx.exp_can) break; new_cap++; dp.push(`✨ **Đột Phá** → **${CANH_GIOI[new_cap].ten}**!`); }
  const {hp_max} = tinhCS({...p,canh_gioi:new_cap});
  await db("UPDATE players SET exp=$1,canh_gioi=$2,dang_tu=TRUE,tu_bat_dau=$3,hp_max=$4,hp=LEAST(hp,$4) WHERE user_id=$5",[new_exp,new_cap,Date.now(),hp_max,uid]);
  const cg=getCG(new_cap), nx2=CANH_GIOI[new_cap+1], pct=nx2?Math.min(100,Math.floor(new_exp/nx2.exp_can*100)):100;
  const embed = new EmbedBuilder().setTitle("⚡ Thu Thập EXP").setColor(dp.length?0xFFD700:embedClr(new_cap))
    .addFields({name:"⏱️ Thời gian",value:fTime(giay),inline:true},{name:"✨ EXP",value:`+${fmt(exp_nhan)}`,inline:true},{name:"📊 Cảnh giới",value:`**${cg.ten}**\n${pBar(pct)} ${pct}%`,inline:false});
  if (dp.length) embed.setDescription(dp.join("\n"));
  embed.setFooter({text:"Tiếp tục tu luyện để đột phá cảnh giới cao hơn!"});
  return msg.reply({embeds:[embed]});
});

// ── danh_boss ─────────────────────────────────────
reg("danh_boss", ["boss","db"], async (msg, args) => {
  const uid = msg.author.id;
  if (!args[0]||args[0]==="list"||args[0]==="ds") {
    const e = new EmbedBuilder().setTitle("👾 Danh Sách Boss").setColor(0xE74C3C).setDescription("Dùng `-danh_boss <id>` để thách đấu\n━━━━━━━━━━━━━━━━━━━━");
    BOSS_LIST.forEach(b=>e.addFields({name:`${b.emoji} ${b.ten} | \`${b.id}\``,value:`Tầng: **${b.yeu_cau_cap}** | ❤️ ${fmt(b.hp)} | ⚔️ ${fmt(b.atk)}\n🏆 +${fmt(b.exp)} EXP, +${fmt(b.linh_thach)} 💠 | ⏱️ CD: ${b.cooldown}ph`,inline:false}));
    return msg.reply({embeds:[e]});
  }
  const boss = BOSS_LIST.find(b=>b.id===args[0].toLowerCase());
  if (!boss) return msg.reply(`❌ Không tìm thấy boss \`${args[0]}\`. Dùng \`-boss list\`.`);
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  const p = r.rows[0];
  if (p.canh_gioi<boss.yeu_cau_cap) return msg.reply(`❌ Cần **${getCG(boss.yeu_cau_cap).ten}** mới đánh được!`);
  const cds = p.boss_cooldown||{}, last=cds[boss.id]||0, el=(Date.now()-last)/60000;
  if (el<boss.cooldown) return msg.reply(`⏳ Boss hồi phục. Còn **${Math.ceil(boss.cooldown-el)} phút**!`);
  const {atk,def} = tinhCS(p), hp_p = Number(p.hp_max);
  const kq = simBoss(atk,def,hp_p,boss);
  cds[boss.id] = Date.now();
  if (kq.thang) {
    const ntm = p.cong_phap==="ma_dao"?Math.max(-100,p.tam_ma-5):p.tam_ma;
    await db("UPDATE players SET exp=exp+$1,linh_thach=linh_thach+$2,boss_cooldown=$3,tam_ma=$4 WHERE user_id=$5",[boss.exp,boss.linh_thach,JSON.stringify(cds),ntm,uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`⚔️ Chiến Thắng! ${boss.emoji} ${boss.ten}`).setColor(0xFFD700)
      .setDescription(`**${msg.author.username}** đánh bại **${boss.ten}**!\n\n${kq.log.slice(0,5).join("\n")}`)
      .addFields({name:"🏆 Phần Thưởng",value:`✨ +${fmt(boss.exp)} EXP\n💠 +${fmt(boss.linh_thach)}`,inline:true},{name:"📊 Tổng dame",value:fmt(kq.td),inline:true},{name:"❤️ HP còn",value:`${fmt(Math.max(0,kq.hp_cuoi))}/${fmt(hp_p)}`,inline:true})
      .setFooter({text:`${kq.luot} lượt`})]});
  } else {
    await db("UPDATE players SET hp=$1,boss_cooldown=$2 WHERE user_id=$3",[Math.floor(hp_p*0.1),JSON.stringify(cds),uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`💀 Thất Bại! ${boss.emoji} ${boss.ten}`).setColor(0xFF0000).setDescription(`**${msg.author.username}** bị đánh bại!\n\n${kq.log.slice(0,5).join("\n")}\n\n*HP còn 10%, tu luyện thêm!*`)]});
  }
});
function simBoss(ap,dp,hp_p,boss) {
  let hp=hp_p,hb=boss.hp,l=0,td=0,log=[];
  while(hp>0&&hb>0&&l<50){l++;let d=Math.max(1,ap-Math.floor(boss.def*0.5));const c=Math.random()<0.15;if(c)d=Math.floor(d*2);hb-=d;td+=d;log.push(`Lượt ${l}: **${fmt(d)}**${c?" ✨CRIT":""} | Boss: ${fmt(Math.max(0,hb))}`);if(hb<=0)break;let db2=Math.max(1,boss.atk-Math.floor(dp*0.5));hp-=db2;log.push(`→ Boss: **${fmt(db2)}** | HP bạn: ${fmt(Math.max(0,hp))}`);}
  return {thang:hb<=0,log,td,hp_cuoi:hp,luot:l};
}

// ── pvp ───────────────────────────────────────────
reg("pvp", ["ty_thi","dau"], async (msg, args) => {
  const uid = msg.author.id, target = msg.mentions.users.first();
  if (!target) return msg.reply("❌ Dùng: `-pvp @người_chơi`");
  if (target.id===uid) return msg.reply("❌ Không thể tự tỷ thí!");
  if (target.bot) return msg.reply("❌ Không thể tỷ thí với bot!");
  const [r1,r2] = await Promise.all([db("SELECT * FROM players WHERE user_id=$1",[uid]),db("SELECT * FROM players WHERE user_id=$1",[target.id])]);
  if (!r1.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  if (!r2.rows.length) return msg.reply(`❌ **${target.username}** chưa bắt đầu!`);
  const p1=r1.rows[0],p2=r2.rows[0];
  if (Math.abs(p1.canh_gioi-p2.canh_gioi)>10) return msg.reply("⚠️ Chênh lệch cảnh giới quá lớn!");
  const s1=tinhCS(p1),s2=tinhCS(p2),kq=simPvP(s1,s2);
  const [wid,lid,wn,ln,wlt,llt] = kq.winner===1?[uid,target.id,msg.author.username,target.username,Number(p1.linh_thach),Number(p2.linh_thach)]:[target.id,uid,target.username,msg.author.username,Number(p2.linh_thach),Number(p1.linh_thach)];
  const cuop = Math.floor(llt*0.05);
  await Promise.all([db("UPDATE players SET pvp_wins=pvp_wins+1,linh_thach=linh_thach+$1 WHERE user_id=$2",[cuop,wid]),db("UPDATE players SET pvp_losses=pvp_losses+1,linh_thach=GREATEST(0,linh_thach-$1) WHERE user_id=$2",[cuop,lid])]);
  return msg.reply({embeds:[new EmbedBuilder().setTitle(`⚔️ Tỷ Thí: ${msg.author.username} vs ${target.username}`).setColor(kq.winner===1?0xFFD700:0xFF6B6B)
    .setDescription(`**🏆 ${wn}** chiến thắng!\n\n${kq.log.slice(0,8).join("\n")}`)
    .addFields({name:`👤 ${msg.author.username}`,value:`${getCG(p1.canh_gioi).ten}\n⚔️${fmt(s1.atk)} 🛡️${fmt(s1.def)}`,inline:true},{name:"VS",value:"⚔️",inline:true},{name:`👤 ${target.username}`,value:`${getCG(p2.canh_gioi).ten}\n⚔️${fmt(s2.atk)} 🛡️${fmt(s2.def)}`,inline:true},{name:"💰 Kết quả",value:`**${wn}** đoạt **${fmt(cuop)} 💠** của **${ln}**`,inline:false})
    .setFooter({text:`${kq.luot} lượt`})]});
});
function simPvP(s1,s2) {
  let h1=s1.hp_max,h2=s2.hp_max,l=0,log=[];
  while(h1>0&&h2>0&&l<30){l++;const d1=Math.max(1,s1.atk-Math.floor(s2.def*0.4)),c1=Math.random()<0.15,a1=c1?Math.floor(d1*2):d1;h2-=a1;log.push(`Lượt ${l}: P1 **${fmt(a1)}**${c1?" ✨":""}. HP P2: ${fmt(Math.max(0,h2))}`);if(h2<=0)break;const d2=Math.max(1,s2.atk-Math.floor(s1.def*0.4)),c2=Math.random()<0.15,a2=c2?Math.floor(d2*2):d2;h1-=a2;log.push(`→ P2 **${fmt(a2)}**${c2?" ✨":""}. HP P1: ${fmt(Math.max(0,h1))}`);}
  return {winner:h1>h2?1:2,log,luot:l};
}

// ── shop ──────────────────────────────────────────
reg("shop", ["cua_hang"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"").toLowerCase();
  if (!sub||sub==="xem"||["vu_khi","bao_boi","cong_phap","bi_phap"].includes(sub)) {
    const loai=["vu_khi","bao_boi","cong_phap","bi_phap"].includes(sub)?sub:"vu_khi";
    const MAP={vu_khi:{items:VU_KHI,title:"⚔️ Shop Vũ Khí",e:"⚔️"},bao_boi:{items:BAO_BOI,title:"💎 Shop Bảo Bối",e:"💎"},cong_phap:{items:CONG_PHAP,title:"📖 Shop Công Pháp",e:"📖"},bi_phap:{items:BI_PHAP,title:"✨ Shop Bí Pháp",e:"✨"}};
    const {items,title,e}=MAP[loai];
    const em=new EmbedBuilder().setTitle(title).setColor(0xF39C12).setDescription(`Dùng \`-shop mua ${loai} <id>\` để mua\n━━━━━━━━━━━━━━━━━━━━`);
    for(const i of items){let v=loai==="vu_khi"?`ID:\`${i.id}\` Tầng:${i.cap} ⚔️+${fmt(i.atk)} 💠${fmt(i.gia)}\n${i.hieu_ung?`✨${i.hieu_ung} | `:""}${i.mo_ta}`:loai==="bao_boi"?`ID:\`${i.id}\` Tầng:${i.cap} ⚔️+${i.atk} 🛡️+${i.def} 💠${fmt(i.gia)}\n${i.hieu_ung?`✨${i.hieu_ung} | `:""}${i.mo_ta}`:loai==="cong_phap"?`ID:\`${i.id}\` 📈+${Math.round(i.exp_bonus*100)}% ⚔️+${Math.round(i.atk_bonus*100)}% 🛡️+${Math.round(i.def_bonus*100)}%\n${i.mo_ta}`:`ID:\`${i.id}\` CD:${i.hoi_chieu}lượt\n${i.mo_ta}`;em.addFields({name:`${e} ${i.ten}`,value:v,inline:false});}
    return msg.reply({embeds:[em]});
  }
  if (sub==="mua") {
    const loai=(args[1]||"").toLowerCase(),iid=(args[2]||"").toLowerCase();
    if(!loai||!iid) return msg.reply("❌ Dùng: `-shop mua <loai> <id>`\nVí dụ: `-shop mua vu_khi linh_kiem`");
    const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);
    if(!r.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
    const p=r.rows[0];
    let item;
    if(loai==="vu_khi") item=VU_KHI.find(i=>i.id===iid);
    else if(loai==="bao_boi") item=BAO_BOI.find(i=>i.id===iid);
    else if(loai==="cong_phap") item=CONG_PHAP.find(i=>i.id===iid);
    else if(loai==="bi_phap") item=BI_PHAP.find(i=>i.id===iid);
    if(!item) return msg.reply(`❌ Không tìm thấy \`${iid}\`. Dùng \`-shop ${loai}\` để xem.`);
    if(loai==="cong_phap"){const gia=CP_GIA[item.id]||10000;if(p.cong_phap===item.id)return msg.reply("⚠️ Đã sở hữu rồi!");if(Number(p.linh_thach)<gia)return msg.reply(`❌ Cần **${fmt(gia)} 💠**!`);await db("UPDATE players SET cong_phap=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[item.id,gia,uid]);return msg.reply(`✅ Đã học **${item.ten}**! Tốn ${fmt(gia)} 💠.`);}
    if(loai==="bi_phap"){const gia=BP_GIA[item.id]||10000,bp=p.bi_phap||[];if(bp.includes(item.id))return msg.reply("⚠️ Đã sở hữu!");if(bp.length>=8)return msg.reply("❌ Tối đa 8 bí pháp!");if(Number(p.linh_thach)<gia)return msg.reply(`❌ Cần **${fmt(gia)} 💠**!`);await db("UPDATE players SET bi_phap=array_append(bi_phap,$1),linh_thach=linh_thach-$2 WHERE user_id=$3",[item.id,gia,uid]);return msg.reply(`✅ Đã học **${item.ten}**! Tốn ${fmt(gia)} 💠.`);}
    if(p.canh_gioi<item.cap)return msg.reply(`❌ Cần tầng **${item.cap}**!`);if(Number(p.linh_thach)<item.gia)return msg.reply(`❌ Cần **${fmt(item.gia)} 💠**!`);
    if(loai==="vu_khi"){await db("UPDATE players SET vu_khi=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[item.id,item.gia,uid]);return msg.reply(`✅ Trang bị **${item.ten}**! Tốn ${fmt(item.gia)} 💠.`);}
    const bb=p.bao_boi||[];if(bb.includes(item.id))return msg.reply("⚠️ Đã sở hữu!");if(bb.length>=8)return msg.reply("❌ Tối đa 8 bảo bối!");await db("UPDATE players SET bao_boi=array_append(bao_boi,$1),linh_thach=linh_thach-$2 WHERE user_id=$3",[item.id,item.gia,uid]);return msg.reply(`✅ Mua **${item.ten}**! Tốn ${fmt(item.gia)} 💠.`);
  }
  return msg.reply("📦 `-shop vu_khi` | `-shop bao_boi` | `-shop cong_phap` | `-shop bi_phap` | `-shop mua <loai> <id>`");
});

// ── donate ────────────────────────────────────────
reg("donate", ["nap","muagoi"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const contact = process.env.DONATE_CONTACT || "Liên hệ Admin để được hỗ trợ!";
  if (sub==="nap"&&uid===ADMIN_ID) {
    const tu=msg.mentions.users.first(),gid=args[2];
    if(!tu||!gid) return msg.reply("❌ Admin dùng: `-donate nap @người_chơi <gói_id>`");
    const goi=GOI_DONATE.find(g=>g.id===gid);
    if(!goi) return msg.reply(`❌ Gói \`${gid}\` không tồn tại.`);
    const r=await db("SELECT user_id FROM players WHERE user_id=$1",[tu.id]);
    if(!r.rows.length) return msg.reply(`❌ **${tu.username}** chưa bắt đầu tu tiên!`);
    await db("UPDATE players SET linh_thach=linh_thach+$1 WHERE user_id=$2",[goi.linh_thach,tu.id]);
    await msg.reply({embeds:[new EmbedBuilder().setTitle("✅ Nạp Donate Thành Công!").setColor(0x00FF88).setDescription(`Admin nạp **${goi.ten}** cho **${tu.username}**!\n💠 +${fmt(goi.linh_thach)} Linh Thạch${goi.bonus?`\n🎁 Bonus: ${goi.bonus}`:""}`) ]});
    try{await tu.send({embeds:[new EmbedBuilder().setTitle("🎉 Donate Thành Công!").setColor(0xFFD700).setDescription(`Cảm ơn bạn đã donate!\nGói **${goi.ten}**:\n💠 +${fmt(goi.linh_thach)} Linh Thạch${goi.bonus?`\n🎁 ${goi.bonus}`:""}`)]})}catch(e){}
    return;
  }
  if (sub==="mua") {
    const goi=GOI_DONATE.find(g=>g.id===args[1]);
    if(!goi) return msg.reply(`❌ Không tìm thấy gói \`${args[1]}\`. Dùng \`-donate\` để xem.`);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`${goi.emoji} ${goi.ten}`).setColor(0xFFD700).setDescription(`**Nội dung:** ${goi.mo_ta}\n**Giá:** ${goi.gia_vnd}\n\n**📋 Hướng dẫn:**\n1. Chuyển khoản ${goi.gia_vnd}\n2. Chụp màn hình giao dịch\n3. Liên hệ: **${contact}**\n4. Ghi rõ: tên Discord + ID gói \`${goi.id}\`\n\nAdmin sẽ nạp trong thời gian sớm nhất!`)]});
  }
  const e=new EmbedBuilder().setTitle("💎 Donate Shop — Linh Thị Đặc Biệt").setColor(0xFFD700).setDescription(`Donate nhận Linh Thạch và vật phẩm đặc biệt!\n📬 **${contact}**\n\n━━━━━━━━━━━━━━━━━━━━`);
  GOI_DONATE.forEach(g=>e.addFields({name:`${g.emoji} ${g.ten} | ID: \`${g.id}\``,value:`📦 ${g.mo_ta}\n💰 **${g.gia_vnd}**`,inline:false}));
  e.addFields({name:"📋 Cách thực hiện",value:"1️⃣ Chọn gói muốn mua\n2️⃣ Chuyển khoản theo thông tin Admin\n3️⃣ Liên hệ Admin kèm ảnh chụp màn hình\n4️⃣ Admin xác nhận và nạp trong 5 phút",inline:false});
  e.setFooter({text:"Donate để ủng hộ server và nhận phần thưởng xứng đáng!"});
  return msg.reply({embeds:[e]});
});

// ── bang_hoi ──────────────────────────────────────
reg("bang_hoi", ["bh","guild"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if(!r.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  const p=r.rows[0];
  if(sub==="tao"){const ten=args.slice(1).join(" ").trim();if(!ten)return msg.reply("❌ `-bang_hoi tao <tên>`");if(p.bang_hoi)return msg.reply("❌ Đã có bang hội rồi!");if(ten.length<2||ten.length>30)return msg.reply("❌ Tên 2-30 ký tự!");if(Number(p.linh_thach)<5000)return msg.reply("❌ Cần **5,000 💠**!");const ex=await db("SELECT id FROM bang_hoi WHERE ten=$1",[ten]);if(ex.rows.length)return msg.reply(`❌ Tên **${ten}** đã tồn tại!`);const bid=ten.toLowerCase().replace(/\s+/g,"_")+"_"+Date.now();await db("INSERT INTO bang_hoi(id,ten,chu_nhan,thanh_vien)VALUES($1,$2,$3,$4)",[bid,ten,uid,[uid]]);await db("UPDATE players SET bang_hoi=$1,linh_thach=linh_thach-5000 WHERE user_id=$2",[ten,uid]);return msg.reply({embeds:[new EmbedBuilder().setTitle("🏯 Bang Hội Thành Lập!").setColor(0xFFD700).setDescription(`**${msg.author.username}** lập bang hội **${ten}**!\nTốn **5,000 💠**.`)]});}
  if(sub==="gia_nhap"||sub==="join"){const ten=args.slice(1).join(" ").trim();if(!ten)return msg.reply("❌ `-bang_hoi gia_nhap <tên>`");if(p.bang_hoi)return msg.reply("❌ Đã có bang hội!");const b=await db("SELECT * FROM bang_hoi WHERE ten=$1",[ten]);if(!b.rows.length)return msg.reply(`❌ Không tìm thấy **${ten}**!`);if(b.rows[0].thanh_vien.length>=50)return msg.reply("❌ Bang đã đủ 50 thành viên!");await db("UPDATE bang_hoi SET thanh_vien=array_append(thanh_vien,$1) WHERE ten=$2",[uid,ten]);await db("UPDATE players SET bang_hoi=$1 WHERE user_id=$2",[ten,uid]);return msg.reply(`✅ Gia nhập bang hội **${ten}**!`);}
  if(sub==="roi"||sub==="leave"){if(!p.bang_hoi)return msg.reply("❌ Chưa gia nhập bang nào!");await db("UPDATE bang_hoi SET thanh_vien=array_remove(thanh_vien,$1) WHERE ten=$2",[uid,p.bang_hoi]);await db("UPDATE players SET bang_hoi=NULL WHERE user_id=$1",[uid]);return msg.reply(`✅ Rời khỏi **${p.bang_hoi}**.`);}
  if(sub==="donate"||sub==="gop"){if(!p.bang_hoi)return msg.reply("❌ Chưa gia nhập bang hội!");const sl=parseInt(args[1]);if(!sl||sl<1)return msg.reply("❌ `-bang_hoi donate <số>`");if(Number(p.linh_thach)<sl)return msg.reply(`❌ Không đủ! Có **${fmt(Number(p.linh_thach))} 💠**.`);await db("UPDATE players SET linh_thach=linh_thach-$1 WHERE user_id=$2",[sl,uid]);await db("UPDATE bang_hoi SET linh_thach=linh_thach+$1 WHERE ten=$2",[sl,p.bang_hoi]);return msg.reply(`✅ Đóng góp **${fmt(sl)} 💠** cho **${p.bang_hoi}**!`);}
  const ten=args.slice(1).join(" ").trim()||p.bang_hoi;if(!ten)return msg.reply("❌ `-bang_hoi xem <tên>`");const b=await db("SELECT * FROM bang_hoi WHERE ten=$1",[ten]);if(!b.rows.length)return msg.reply(`❌ Không tìm thấy **${ten}**!`);const bh=b.rows[0];
  return msg.reply({embeds:[new EmbedBuilder().setTitle(`🏯 ${bh.ten}`).setColor(0x3498DB).addFields({name:"👑 Chủ Nhân",value:`<@${bh.chu_nhan}>`,inline:true},{name:"👥 Thành Viên",value:`${bh.thanh_vien.length}/50`,inline:true},{name:"💠 Quỹ Bang",value:fmt(Number(bh.linh_thach)),inline:true},{name:"📋 Mô Tả",value:bh.mo_ta||"Chưa có mô tả",inline:false})]});
});

// ── dong_phu ──────────────────────────────────────
reg("dong_phu", ["dp","cave"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  if(sub==="xem"||sub==="list"){const e=new EmbedBuilder().setTitle("🏔️ Danh Sách Động Phủ").setColor(0x8E44AD).setDescription("Dùng `-dong_phu thue <id>` để thuê.");DONG_PHU.forEach(d=>e.addFields({name:`${d.emoji} ${d.ten} | \`${d.id}\``,value:`Tầng:**${d.yeu_cau_cap}** 📈+${Math.round(d.exp_bonus*100)}% ⚔️+${Math.round(d.atk_bonus*100)}% 🛡️+${Math.round(d.def_bonus*100)}%\n💠${fmt(d.gia_thue)} | ${d.mo_ta}`,inline:false}));return msg.reply({embeds:[e]});}
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];
  if(sub==="thue"||sub==="rent"){const d=DONG_PHU.find(x=>x.id===(args[1]||"").toLowerCase());if(!d)return msg.reply("❌ Không tìm thấy. Dùng `-dong_phu xem`.");if(p.canh_gioi<d.yeu_cau_cap)return msg.reply(`❌ Cần tầng **${d.yeu_cau_cap}**!`);if(Number(p.linh_thach)<d.gia_thue)return msg.reply(`❌ Cần **${fmt(d.gia_thue)} 💠**!`);await db("UPDATE players SET dong_phu=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[d.id,d.gia_thue,uid]);return msg.reply({embeds:[new EmbedBuilder().setTitle(`${d.emoji} Đã Thuê ${d.ten}!`).setColor(0x8E44AD).setDescription(`📈+${Math.round(d.exp_bonus*100)}% ⚔️+${Math.round(d.atk_bonus*100)}% 🛡️+${Math.round(d.def_bonus*100)}%\nTốn **${fmt(d.gia_thue)} 💠**.`)]});}
  if(sub==="roi"||sub==="leave"){if(!p.dong_phu)return msg.reply("❌ Chưa thuê động phủ nào!");const d=DONG_PHU.find(x=>x.id===p.dong_phu);await db("UPDATE players SET dong_phu=NULL WHERE user_id=$1",[uid]);return msg.reply(`✅ Rời **${d?.ten||p.dong_phu}**.`);}
  return msg.reply("❌ `-dong_phu [xem|thue <id>|roi]`");
});

// ── bi_phap ───────────────────────────────────────
reg("bi_phap", ["bp","skill"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];
  if(sub==="xem"||sub==="list"){const bp=p.bi_phap||[];if(!bp.length)return msg.reply("📭 Chưa có bí pháp nào! Mua tại `-shop bi_phap`.");const e=new EmbedBuilder().setTitle("✨ Bí Pháp Của Bạn").setColor(0x9B59B6);for(const id of bp){const b=BI_PHAP.find(x=>x.id===id);if(!b)continue;const st=b.loai==="tan_cong"||b.loai==="ma_dao"?`⚔️ ${b.sat_thuong_pct*100}% ATK${b.tieu_hao_hp_pct?` | ⚠️ -${b.tieu_hao_hp_pct*100}% HP`:""}`:b.loai==="phong_thu"?`🛡️ Giảm ${b.giam_dame_pct*100}% dame`:`❤️ Hồi ${b.heal_pct*100}% HP`;e.addFields({name:`✨ ${b.ten} | \`${b.id}\``,value:`${b.mo_ta}\n${st} | 🔄 CD: ${b.hoi_chieu} lượt`,inline:false});}return msg.reply({embeds:[e]});}
  if(sub==="kich_hoat"||sub==="kh"||sub==="use"){const bpId=(args[1]||"").toLowerCase(),mt=args[2]||"kẻ địch";const bp=p.bi_phap||[];if(!bpId)return msg.reply("❌ `-bi_phap kich_hoat <id>`");if(!bp.includes(bpId))return msg.reply(`❌ Không có \`${bpId}\`!`);const b=BI_PHAP.find(x=>x.id===bpId);if(!b)return msg.reply("❌ Bí pháp không tồn tại!");const {atk,hp_max}=tinhCS(p);let kqStr="";if(b.loai==="tan_cong"||b.loai==="ma_dao"){const d=Math.floor(atk*b.sat_thuong_pct);let ex="";if(b.tieu_hao_hp_pct){const th=Math.floor(hp_max*b.tieu_hao_hp_pct);await db("UPDATE players SET hp=GREATEST(1,hp-$1),tam_ma=GREATEST(-100,tam_ma-10) WHERE user_id=$2",[th,uid]);ex=`\n⚠️ Mất ${fmt(th)} HP.`;}kqStr=`💥 Gây **${fmt(d)}** sát thương lên **${mt}**!${ex}`;}else if(b.loai==="phong_thu"){kqStr=`🛡️ Giảm **${b.giam_dame_pct*100}%** sát thương!`;}else{const h=Math.floor(hp_max*b.heal_pct);await db("UPDATE players SET hp=LEAST(hp_max,hp+$1) WHERE user_id=$2",[h,uid]);kqStr=`❤️ Hồi phục **${fmt(h)}** HP!`;}return msg.reply({embeds:[new EmbedBuilder().setTitle(`✨ ${b.ten}`).setColor(0x9B59B6).setDescription(`**${msg.author.username}** tung **${b.ten}**!\n\n${kqStr}`).setFooter({text:b.mo_ta})]});}
  return msg.reply("❌ `-bi_phap [xem|kich_hoat <id>]`");
});

// ── nghe ──────────────────────────────────────────
reg("nghe", ["job","profession"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  if(sub==="xem"||sub==="list"){const e=new EmbedBuilder().setTitle("⚗️ Danh Sách Nghề Nghiệp").setColor(0x1ABC9C).setDescription("Đổi nghề tốn **2,000 💠**. Dùng `-nghe chon <id>`.");for(const[k,v]of Object.entries(NGHE)){const bs=Object.entries(v.bonus).map(([bk,bv])=>`${bk}:+${Math.round(bv*100)}%`).join(", ");e.addFields({name:`${v.emoji} ${v.ten} | \`${k}\``,value:`${v.mo_ta}\n✨ ${bs}`,inline:false});}return msg.reply({embeds:[e]});}
  if(sub==="chon"||sub==="chọn"||sub==="choose"){const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];const nk=(args[1]||"").toLowerCase();if(!NGHE[nk])return msg.reply("❌ Nghề không hợp lệ! Dùng `-nghe xem`.");if(p.nghe===nk)return msg.reply("⚠️ Đang theo nghề này rồi!");const phi=p.nghe==="luyen_dan"?0:2000;if(phi>0&&Number(p.linh_thach)<phi)return msg.reply(`❌ Cần **${fmt(phi)} 💠**!`);await db("UPDATE players SET nghe=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[nk,phi,uid]);return msg.reply(`${NGHE[nk].emoji} Đã chọn nghề **${NGHE[nk].ten}**!${phi?` Tốn ${fmt(phi)} 💠.`:""}`);}
  return msg.reply("❌ `-nghe [xem|chon <id>]`");
});

// ── tam_ma ────────────────────────────────────────
reg("tam_ma", ["tm","heart"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];
  if(sub==="xem"){const tm=getTamMa(p.tam_ma);return msg.reply({embeds:[new EmbedBuilder().setTitle("🧿 Tâm Ma Trạng Thái").setColor(p.tam_ma>=40?0x3498DB:0x8B0000).setDescription(`**${tm.emoji} ${tm.ten}** (Điểm: **${p.tam_ma}**/100)\n\n${tm.mo_ta}\n\n━━━━━━━━━━━━━━━━━━━━\n😇 **Nhân Đạo** (≥80): +15% EXP, +10% DEF\n😐 **Trung Dung** (40-79): Không hiệu ứng\n😈 **Ma Đạo** (0-39): +20% ATK, -10% DEF\n👿 **Ác Ma** (<0): +35% ATK, -20% DEF\n\n**Thay đổi:**\n› \`-tam_ma tu_tam <số>\` — Tịnh hóa (1,000💠/lần)\n› \`-tam_ma nhap_ma <số>\` — Sa vào ma đạo`)]});}
  if(sub==="tu_tam"){const sl=parseInt(args[1])||1;if(sl<1||sl>10)return msg.reply("❌ Số lần 1-10!");const phi=1000*sl;if(Number(p.linh_thach)<phi)return msg.reply(`❌ Cần **${fmt(phi)} 💠**!`);if(p.tam_ma>=100)return msg.reply("✅ Tâm ma đã tối cao!");const tang=Math.min(100-p.tam_ma,sl*10),ntm=p.tam_ma+tang;await db("UPDATE players SET tam_ma=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[ntm,phi,uid]);const tm=getTamMa(ntm);return msg.reply(`✨ Tâm ma: **${p.tam_ma}** → **${ntm}** (${tm.emoji} ${tm.ten}). Tốn **${fmt(phi)} 💠**.`);}
  if(sub==="nhap_ma"){const sl=parseInt(args[1])||1;if(sl<1||sl>10)return msg.reply("❌ Số lần 1-10!");if(p.tam_ma<=-100)return msg.reply("☠️ Đã hoàn toàn sa vào ác ma!");const giam=Math.min(p.tam_ma+100,sl*15),ntm=p.tam_ma-giam;await db("UPDATE players SET tam_ma=$1 WHERE user_id=$2",[ntm,uid]);const tm=getTamMa(ntm);return msg.reply(`😈 Tâm ma: **${p.tam_ma}** → **${ntm}** (${tm.emoji} ${tm.ten})\n⚠️ Ma tính ăn mòn chân đạo!`);}
  return msg.reply("❌ `-tam_ma [xem|tu_tam <số>|nhap_ma <số>]`");
});

// ── huyet_mach ────────────────────────────────────
reg("huyet_mach", ["hm","bloodline"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];
  if(sub==="xem"){const lc=LINH_CAN[p.linh_can],hm=HUYET_MACH[p.huyet_mach];return msg.reply({embeds:[new EmbedBuilder().setTitle("🧬 Huyết Mạch & Linh Căn").setColor(0xE74C3C).addFields({name:`${lc.emoji} Linh Căn: ${lc.ten}`,value:`⚔️+${Math.round(lc.bonus_atk*100)}% 🛡️+${Math.round(lc.bonus_def*100)}% 📈+${Math.round(lc.bonus_exp*100)}%\n*⚠️ Thiên mệnh — không thể thay đổi!*`,inline:false},{name:`${hm.emoji} Huyết Mạch: ${hm.ten}`,value:`✨ Nhân chỉ số: x${hm.multiplier} | Tỉ lệ: ${hm.rate}%`,inline:false},{name:"📊 Tất Cả Huyết Mạch",value:Object.entries(HUYET_MACH).map(([k,v])=>`${v.emoji} **${v.ten}**: x${v.multiplier} (${v.rate}%)`).join("\n"),inline:false},{name:"🌀 Chuyển Hóa",value:"`-huyet_mach chuyen_hoa` — Thử vận may lên cấp cao hơn!\n💠 50,000 | Tỉ lệ: 30%",inline:false})]});}
  if(sub==="chuyen_hoa"||sub==="ch"){if(p.huyet_mach==="tien")return msg.reply("✨ Đã đạt **Tiên Huyết** — tối cao rồi!");if(Number(p.linh_thach)<50000)return msg.reply("❌ Cần **50,000 💠**!");await db("UPDATE players SET linh_thach=linh_thach-50000 WHERE user_id=$1",[uid]);const ord=["pham","linh","than","thanh","tien"],idx=ord.indexOf(p.huyet_mach);if(Math.random()<0.30){const nk=ord[idx+1],nh=HUYET_MACH[nk];await db("UPDATE players SET huyet_mach=$1 WHERE user_id=$2",[nk,uid]);return msg.reply({embeds:[new EmbedBuilder().setTitle("🌟 Chuyển Hóa Thành Công!").setColor(0xFFD700).setDescription(`${HUYET_MACH[p.huyet_mach].emoji} **${HUYET_MACH[p.huyet_mach].ten}** → ${nh.emoji} **${nh.ten}**\nNhân chỉ số: x**${nh.multiplier}** | Tốn 50,000 💠`)]});}return msg.reply(`💔 Chuyển hóa thất bại! Giữ nguyên. Mất **50,000 💠**.\n*Vận mệnh không theo ý muốn...*`);}
  return msg.reply("❌ `-huyet_mach [xem|chuyen_hoa]`");
});

// ── truyen_thua ───────────────────────────────────
reg("truyen_thua", ["tt2","heritage","inherit"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  if(sub==="xem"||sub==="list"){const e=new EmbedBuilder().setTitle("📜 Truyền Thừa Cổ Đại").setColor(0xE67E22).setDescription("Dùng `-truyen_thua chon <id>` để tiếp nhận.");for(const t of TRUYEN_THUA_LIST){const cp=CONG_PHAP.find(c=>c.id===t.cong_phap),bp=BI_PHAP.find(b=>b.id===t.bi_phap);e.addFields({name:`${t.emoji} ${t.ten} | \`${t.id}\``,value:`Tầng:**${t.yeu_cau_cap}** 💠${fmt(t.linh_thach)}\n${t.mo_ta}\n📖 ${cp?.ten} + ✨ ${bp?.ten}`,inline:false});}return msg.reply({embeds:[e]});}
  if(sub==="chon"||sub==="chọn"){const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];const id=(args[1]||"").toLowerCase(),tt=TRUYEN_THUA_LIST.find(t=>t.id===id);if(!tt)return msg.reply(`❌ Không tìm thấy \`${id}\`. Dùng \`-truyen_thua xem\`.`);if(p.canh_gioi<tt.yeu_cau_cap)return msg.reply(`❌ Cần tầng **${tt.yeu_cau_cap}**!`);if(Number(p.linh_thach)<tt.linh_thach)return msg.reply(`❌ Cần **${fmt(tt.linh_thach)} 💠**!`);const bp=[...(p.bi_phap||[])];if(!bp.includes(tt.bi_phap))bp.push(tt.bi_phap);const ntm=tt.tam_ma_penalty?Math.max(-100,p.tam_ma-tt.tam_ma_penalty):p.tam_ma;await db("UPDATE players SET cong_phap=$1,bi_phap=$2,linh_thach=linh_thach-$3,tam_ma=$4 WHERE user_id=$5",[tt.cong_phap,bp,tt.linh_thach,ntm,uid]);const cp=CONG_PHAP.find(c=>c.id===tt.cong_phap),bpp=BI_PHAP.find(b=>b.id===tt.bi_phap);return msg.reply({embeds:[new EmbedBuilder().setTitle(`${tt.emoji} Tiếp Nhận Truyền Thừa!`).setColor(0xE67E22).setDescription(`**${tt.ten}**\n\n📖 **${cp?.ten}**\n✨ **${bpp?.ten}**\n${tt.tam_ma_penalty?`⚠️ Tâm ma -${tt.tam_ma_penalty}\n`:""}💠 Tốn **${fmt(tt.linh_thach)}**`)]});}
  return msg.reply("❌ `-truyen_thua [xem|chon <id>]`");
});

// ── bang_xep_hang ─────────────────────────────────
reg("bang_xep_hang", ["bxh","top","rank"], async (msg, args) => {
  const loai=(args[0]||"canh_gioi").toLowerCase();
  let order,title;
  if(loai==="linh_thach"||loai==="lt"){order="linh_thach DESC";title="💠 Bảng Xếp Hạng Linh Thạch";}
  else if(loai==="pvp"){order="pvp_wins DESC";title="⚔️ Bảng Xếp Hạng PvP";}
  else{order="canh_gioi DESC, exp DESC";title="🏆 Bảng Xếp Hạng Cảnh Giới";}
  const r=await db(`SELECT username,canh_gioi,exp,linh_thach,pvp_wins,pvp_losses FROM players ORDER BY ${order} LIMIT 10`);
  if(!r.rows.length)return msg.reply("📭 Chưa có ai tu tiên!");
  const md=["🥇","🥈","🥉","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
  const rows=r.rows.map((p,i)=>{const cg=getCG(p.canh_gioi);const v=loai==="linh_thach"?`💠${fmt(Number(p.linh_thach))} | ${cg.ten}`:loai==="pvp"?`⚔️${p.pvp_wins}W/${p.pvp_losses}L | ${cg.ten}`:`${cg.ten} | ${fmt(Number(p.exp))} EXP`;return `${md[i]} **${p.username}** — ${v}`;});
  return msg.reply({embeds:[new EmbedBuilder().setTitle(title).setColor(0xFFD700).setDescription(rows.join("\n")).setFooter({text:"Top 10 tu tiên giả"})]});
});

// ── huong_dan ─────────────────────────────────────
reg("huong_dan", ["help","hd","lenh"], async (msg, args) => {
  const e1=new EmbedBuilder().setTitle("🌌 Tu Tiên Bot — Hướng Dẫn Nhập Môn").setColor(0x00BFFF).setDescription(
    "Bắt đầu từ Phàm Nhân, tu luyện vượt 39 cảnh giới để đạt cõi Tiên Nhân!\n\n━━━━━━━━━━━━━━━━━━━━\n**🔰 BƯỚC BẮT ĐẦU**\n1️⃣ `-bat_dau` — Khai mở linh căn & huyết mạch *(1 lần duy nhất!)*\n2️⃣ `-tu_luyen bat_dau` — Vào thiền định tích EXP\n3️⃣ `-tu_luyen thu_thap` — Thu EXP + tự đột phá\n4️⃣ `-thong_tin` — Kiểm tra trạng thái\n\n━━━━━━━━━━━━━━━━━━━━\n**🌟 CẢNH GIỚI** *(39 tầng)*\n⚪ Phàm Nhân → 🟢 Luyện Khí (1-9) → 🟡 Trúc Cơ (10-13)\n🔵 Kết Đan (14-17) → 🟣 Nguyên Anh (18-21) → 🔴 Hóa Thần (22-25)\n🟠 Luyện Hư (26-29) → 🌀 Hợp Thể (30-33) → ✨ Đại Thừa (34-37)\n⚡ Độ Kiếp (38) → 🌟 **TIÊN NHÂN** (39)"
  );
  const e2=new EmbedBuilder().setTitle("📜 Danh Sách Tất Cả Lệnh").setColor(0xFFD700).setDescription("Prefix: **`-`** | Alias viết tắt trong `[]`").addFields(
    {name:"🧘 Tu Luyện & Nhân Vật",value:"`-bat_dau` [`-bd`] — Khai mở thiên tư *(1 lần)*\n`-thong_tin` [`-tt`] — Xem trạng thái (thêm @tag xem người khác)\n`-tu_luyen bat_dau` [`-tl bd`] — Bắt đầu tu luyện\n`-tu_luyen thu_thap` [`-tl`] — Thu EXP + đột phá\n`-tu_luyen dung` — Dừng tu luyện",inline:false},
    {name:"🧬 Thiên Tư",value:"`-huyet_mach xem` [`-hm xem`] — Xem linh căn & huyết mạch\n`-huyet_mach chuyen_hoa` — Thử chuyển hóa huyết mạch (30%)\n`-tam_ma xem` [`-tm`] — Xem tâm ma\n`-tam_ma tu_tam <số>` — Tịnh hóa (1,000💠/lần)\n`-tam_ma nhap_ma <số>` — Sa vào ma đạo",inline:false},
    {name:"⚔️ Chiến Đấu",value:"`-danh_boss list` [`-boss list`] — Xem boss\n`-danh_boss <id>` — Thách đấu boss\n`-pvp @người` — Tỷ thí, cướp 5% linh thạch\n`-bi_phap xem` [`-bp xem`] — Xem bí pháp\n`-bi_phap kich_hoat <id>` — Kích hoạt bí pháp",inline:false},
    {name:"📖 Truyền Thừa & Nghề",value:"`-truyen_thua xem` — Xem truyền thừa\n`-truyen_thua chon <id>` — Tiếp nhận truyền thừa\n`-nghe xem` — Xem nghề\n`-nghe chon <id>` — Chọn nghề\n`-dong_phu xem` [`-dp xem`] — Xem động phủ\n`-dong_phu thue <id>` — Thuê động phủ",inline:false},
    {name:"🏪 Shop & Kinh Tế",value:"`-shop vu_khi` / `-shop bao_boi` / `-shop cong_phap` / `-shop bi_phap`\n`-shop mua <loai> <id>` — Mua vật phẩm\n`-donate` [`-nap`] — Xem gói Donate từ Admin\n`-donate nap @người <id>` — *[Admin]* Nạp cho người chơi",inline:false},
    {name:"🏯 Bang Hội",value:"`-bang_hoi tao <tên>` [`-bh tao`] — Lập bang (5,000💠)\n`-bang_hoi gia_nhap <tên>` — Gia nhập\n`-bang_hoi xem` — Xem thông tin\n`-bang_hoi donate <số>` — Đóng góp vào quỹ bang\n`-bang_hoi roi` — Rời bang",inline:false},
    {name:"🏆 Bảng Xếp Hạng",value:"`-bxh` [`-top`] — Xếp hạng cảnh giới\n`-bxh linh_thach` — Xếp hạng linh thạch\n`-bxh pvp` — Xếp hạng tỷ thí",inline:false},
  ).setFooter({text:"Dùng -help bất kỳ lúc nào để xem lại!"});
  const e3=new EmbedBuilder().setTitle("💡 Mẹo Tu Tiên").setColor(0x2ECC71).setDescription(
    "**🌟 Linh Căn & Huyết Mạch** — Cố định khi tạo, KHÔNG thay đổi!\n\n**⏱️ Tu Luyện AFK** — Tích EXP theo thời gian thực, không cần online!\n→ `-tu_luyen bat_dau` → thoát ra → `-tu_luyen thu_thap` nhận EXP\n\n**⚔️ Tăng Chiến Lực**\n→ Mua vũ khí/bảo bối: `-shop`\n→ Tiếp nhận truyền thừa: `-truyen_thua`\n→ Thuê động phủ tăng tốc: `-dong_phu`\n\n**💠 Kiếm Linh Thạch**\n→ Đánh boss: `-boss list` rồi `-boss <id>`\n→ Tỷ thí PvP: `-pvp @người`\n→ Donate: `-donate`"
  );
  return msg.reply({embeds:[e1,e2,e3]});
});

// ════════════════════════════════════════════════
//  KHỞI ĐỘNG BOT
// ════════════════════════════════════════════════
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

client.once("ready", async () => {
  console.log(`\n🌌 Bot Tu Tiên đã sẵn sàng!`);
  console.log(`📡 Đăng nhập: ${client.user.tag}`);
  console.log(`🏯 Phục vụ ${client.guilds.cache.size} server(s)`);
  console.log(`🔑 Prefix: "${PREFIX}" | Lệnh: ${[...new Set(COMMANDS.values())].length}`);
  try { await initDB(); } catch (e) { console.error("❌ Lỗi DB:", e); }
  client.user.setActivity(`⚔️ Tu Tiên | ${PREFIX}huong_dan`, { type: 0 });
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.content.startsWith(PREFIX)) return;
  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const cmd = args.shift().toLowerCase();
  const handler = COMMANDS.get(cmd);
  if (!handler) return;
  try { await handler(message, args, client); }
  catch (err) { console.error(`❌ Lỗi [${cmd}]:`, err); message.reply("❌ Có lỗi xảy ra!").catch(()=>{}); }
});

setInterval(() => {
  console.log(`💓 ${new Date().toLocaleString("vi-VN")} | Guilds: ${client.guilds.cache.size}`);
}, 10 * 60 * 1000);

if (!process.env.DISCORD_TOKEN) { console.error("❌ Thiếu DISCORD_TOKEN!"); process.exit(1); }
client.login(process.env.DISCORD_TOKEN).catch(e => { console.error("❌ Không đăng nhập được:", e.message); process.exit(1); });
