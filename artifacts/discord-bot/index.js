require("dotenv").config();
const { Client, GatewayIntentBits, EmbedBuilder } = require("discord.js");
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
    linh_thach BIGINT DEFAULT 0,
    linh_can TEXT DEFAULT 'moc', huyet_mach TEXT DEFAULT 'pham',
    cong_phap TEXT DEFAULT 'thap_huyen', nghe TEXT DEFAULT 'luyen_dan',
    tam_ma INT DEFAULT 100, dang_tu BOOLEAN DEFAULT FALSE,
    tu_bat_dau BIGINT DEFAULT 0, dong_phu TEXT DEFAULT NULL,
    bang_hoi TEXT DEFAULT NULL, vu_khi TEXT DEFAULT 'kiem_go',
    bao_boi TEXT[] DEFAULT '{}', bi_phap TEXT[] DEFAULT '{}',
    boss_cooldown JSONB DEFAULT '{}',
    pvp_wins INT DEFAULT 0, pvp_losses INT DEFAULT 0,
    linh_thao JSONB DEFAULT '{}',
    dan_duoc JSONB DEFAULT '{}',
    phu_luc JSONB DEFAULT '{}',
    buff_active JSONB DEFAULT '{}',
    vu_khi_cap INT DEFAULT 0,
    kiem_thao_cd BIGINT DEFAULT 0,
    am_sat_cd BIGINT DEFAULT 0,
    phong_thuy_cd BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
  )`);
  await db(`CREATE TABLE IF NOT EXISTS bang_hoi (
    id TEXT PRIMARY KEY, ten TEXT UNIQUE NOT NULL,
    chu_nhan TEXT NOT NULL, mo_ta TEXT DEFAULT '',
    thanh_vien TEXT[] DEFAULT '{}', linh_thach BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
  )`);
  const newCols = [
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS linh_thao JSONB DEFAULT '{}'",
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS dan_duoc JSONB DEFAULT '{}'",
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS phu_luc JSONB DEFAULT '{}'",
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS buff_active JSONB DEFAULT '{}'",
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS vu_khi_cap INT DEFAULT 0",
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS kiem_thao_cd BIGINT DEFAULT 0",
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS am_sat_cd BIGINT DEFAULT 0",
    "ALTER TABLE players ADD COLUMN IF NOT EXISTS phong_thuy_cd BIGINT DEFAULT 0",
  ];
  for (const q of newCols) await db(q).catch(() => {});
  console.log("✅ Database khởi tạo xong.");
}

// ════════════════════════════════════════════════
//  DỮ LIỆU: CẢNH GIỚI
// ════════════════════════════════════════════════
const CANH_GIOI = [
  { ten: "Phàm Nhân",            cap: 0,  exp_can: 0,          hp_base: 100,       atk_base: 10,       def_base: 5    },
  { ten: "Luyện Khí Tầng 1",    cap: 1,  exp_can: 100,        hp_base: 150,       atk_base: 15,       def_base: 8    },
  { ten: "Luyện Khí Tầng 2",    cap: 2,  exp_can: 250,        hp_base: 200,       atk_base: 20,       def_base: 12   },
  { ten: "Luyện Khí Tầng 3",    cap: 3,  exp_can: 500,        hp_base: 280,       atk_base: 28,       def_base: 16   },
  { ten: "Luyện Khí Tầng 4",    cap: 4,  exp_can: 900,        hp_base: 380,       atk_base: 38,       def_base: 22   },
  { ten: "Luyện Khí Tầng 5",    cap: 5,  exp_can: 1500,       hp_base: 500,       atk_base: 50,       def_base: 30   },
  { ten: "Luyện Khí Tầng 6",    cap: 6,  exp_can: 2400,       hp_base: 650,       atk_base: 65,       def_base: 40   },
  { ten: "Luyện Khí Tầng 7",    cap: 7,  exp_can: 3800,       hp_base: 830,       atk_base: 83,       def_base: 52   },
  { ten: "Luyện Khí Tầng 8",    cap: 8,  exp_can: 5800,       hp_base: 1050,      atk_base: 105,      def_base: 66   },
  { ten: "Luyện Khí Tầng 9",    cap: 9,  exp_can: 8500,       hp_base: 1300,      atk_base: 130,      def_base: 82   },
  { ten: "Trúc Cơ Sơ Kỳ",      cap: 10, exp_can: 13000,      hp_base: 2000,      atk_base: 200,      def_base: 120  },
  { ten: "Trúc Cơ Trung Kỳ",   cap: 11, exp_can: 20000,      hp_base: 3000,      atk_base: 300,      def_base: 180  },
  { ten: "Trúc Cơ Hậu Kỳ",     cap: 12, exp_can: 30000,      hp_base: 4500,      atk_base: 450,      def_base: 270  },
  { ten: "Trúc Cơ Viên Mãn",   cap: 13, exp_can: 45000,      hp_base: 6500,      atk_base: 650,      def_base: 390  },
  { ten: "Kết Đan Sơ Kỳ",      cap: 14, exp_can: 70000,      hp_base: 10000,     atk_base: 1000,     def_base: 600  },
  { ten: "Kết Đan Trung Kỳ",   cap: 15, exp_can: 110000,     hp_base: 15000,     atk_base: 1500,     def_base: 900  },
  { ten: "Kết Đan Hậu Kỳ",     cap: 16, exp_can: 170000,     hp_base: 22000,     atk_base: 2200,     def_base: 1320 },
  { ten: "Kết Đan Viên Mãn",   cap: 17, exp_can: 260000,     hp_base: 32000,     atk_base: 3200,     def_base: 1920 },
  { ten: "Nguyên Anh Sơ Kỳ",   cap: 18, exp_can: 400000,     hp_base: 50000,     atk_base: 5000,     def_base: 3000 },
  { ten: "Nguyên Anh Trung Kỳ", cap: 19, exp_can: 620000,     hp_base: 75000,     atk_base: 7500,     def_base: 4500 },
  { ten: "Nguyên Anh Hậu Kỳ",  cap: 20, exp_can: 950000,     hp_base: 110000,    atk_base: 11000,    def_base: 6600 },
  { ten: "Nguyên Anh Viên Mãn", cap: 21, exp_can: 1450000,    hp_base: 160000,    atk_base: 16000,    def_base: 9600 },
  { ten: "Hóa Thần Sơ Kỳ",     cap: 22, exp_can: 2200000,    hp_base: 250000,    atk_base: 25000,    def_base: 15000},
  { ten: "Hóa Thần Trung Kỳ",  cap: 23, exp_can: 3300000,    hp_base: 380000,    atk_base: 38000,    def_base: 22800},
  { ten: "Hóa Thần Hậu Kỳ",    cap: 24, exp_can: 5000000,    hp_base: 560000,    atk_base: 56000,    def_base: 33600},
  { ten: "Hóa Thần Viên Mãn",  cap: 25, exp_can: 7500000,    hp_base: 820000,    atk_base: 82000,    def_base: 49200},
  { ten: "Luyện Hư Sơ Kỳ",     cap: 26, exp_can: 11000000,   hp_base: 1200000,   atk_base: 120000,   def_base: 72000},
  { ten: "Luyện Hư Trung Kỳ",  cap: 27, exp_can: 16500000,   hp_base: 1800000,   atk_base: 180000,   def_base: 108000},
  { ten: "Luyện Hư Hậu Kỳ",    cap: 28, exp_can: 25000000,   hp_base: 2700000,   atk_base: 270000,   def_base: 162000},
  { ten: "Luyện Hư Viên Mãn",  cap: 29, exp_can: 37000000,   hp_base: 4000000,   atk_base: 400000,   def_base: 240000},
  { ten: "Hợp Thể Sơ Kỳ",      cap: 30, exp_can: 55000000,   hp_base: 6000000,   atk_base: 600000,   def_base: 360000},
  { ten: "Hợp Thể Trung Kỳ",   cap: 31, exp_can: 82000000,   hp_base: 9000000,   atk_base: 900000,   def_base: 540000},
  { ten: "Hợp Thể Hậu Kỳ",     cap: 32, exp_can: 120000000,  hp_base: 13500000,  atk_base: 1350000,  def_base: 810000},
  { ten: "Hợp Thể Viên Mãn",   cap: 33, exp_can: 180000000,  hp_base: 20000000,  atk_base: 2000000,  def_base: 1200000},
  { ten: "Đại Thừa Sơ Kỳ",     cap: 34, exp_can: 270000000,  hp_base: 30000000,  atk_base: 3000000,  def_base: 1800000},
  { ten: "Đại Thừa Trung Kỳ",  cap: 35, exp_can: 400000000,  hp_base: 45000000,  atk_base: 4500000,  def_base: 2700000},
  { ten: "Đại Thừa Hậu Kỳ",    cap: 36, exp_can: 600000000,  hp_base: 67000000,  atk_base: 6700000,  def_base: 4020000},
  { ten: "Đại Thừa Viên Mãn",  cap: 37, exp_can: 900000000,  hp_base: 100000000, atk_base: 10000000, def_base: 6000000},
  { ten: "Độ Kiếp Kỳ",          cap: 38, exp_can: 1400000000, hp_base: 200000000, atk_base: 20000000, def_base: 12000000},
  { ten: "Tiên Nhân",           cap: 39, exp_can: 2500000000, hp_base: 500000000, atk_base: 50000000, def_base: 30000000},
];

const LINH_CAN = {
  kim:     { ten: "Kim Linh Căn",      bonus_atk: 0.15, bonus_def: 0.10, bonus_exp: 0.00, emoji: "⚔️" },
  moc:     { ten: "Mộc Linh Căn",      bonus_atk: 0.05, bonus_def: 0.05, bonus_exp: 0.20, emoji: "🌿" },
  thuy:    { ten: "Thủy Linh Căn",     bonus_atk: 0.05, bonus_def: 0.15, bonus_exp: 0.10, emoji: "💧" },
  hoa:     { ten: "Hỏa Linh Căn",      bonus_atk: 0.25, bonus_def:-0.05, bonus_exp: 0.05, emoji: "🔥" },
  tho:     { ten: "Thổ Linh Căn",      bonus_atk: 0.00, bonus_def: 0.25, bonus_exp: 0.05, emoji: "🪨" },
  hon_don: { ten: "Hỗn Độn Linh Căn",  bonus_atk: 0.20, bonus_def: 0.20, bonus_exp: 0.15, emoji: "🌀" },
  am:      { ten: "Âm Linh Căn",       bonus_atk: 0.10, bonus_def: 0.05, bonus_exp: 0.12, emoji: "🌑" },
  duong:   { ten: "Dương Linh Căn",    bonus_atk: 0.12, bonus_def: 0.08, bonus_exp: 0.10, emoji: "☀️" },
  thunder: { ten: "Lôi Linh Căn",      bonus_atk: 0.30, bonus_def:-0.10, bonus_exp: 0.00, emoji: "⚡" },
  phong:   { ten: "Phong Linh Căn",    bonus_atk: 0.08, bonus_def: 0.00, bonus_exp: 0.25, emoji: "🌪️" },
};

const HUYET_MACH = {
  pham:  { ten: "Phàm Huyết",  multiplier: 1.0, emoji: "⚪", rate: 50 },
  linh:  { ten: "Linh Huyết",  multiplier: 1.3, emoji: "🟢", rate: 30 },
  than:  { ten: "Thần Huyết",  multiplier: 1.7, emoji: "🔵", rate: 15 },
  thanh: { ten: "Thánh Huyết", multiplier: 2.2, emoji: "🟣", rate:  4 },
  tien:  { ten: "Tiên Huyết",  multiplier: 3.0, emoji: "🟡", rate:  1 },
};

const CONG_PHAP = [
  { id: "thap_huyen",   ten: "Thập Huyền Công Pháp",    exp_bonus: 0.10, atk_bonus: 0.10, def_bonus: 0.00, mo_ta: "Công pháp cơ bản, tăng EXP và ATK." },
  { id: "thien_long",   ten: "Thiên Long Quyết",         exp_bonus: 0.05, atk_bonus: 0.25, def_bonus: 0.05, mo_ta: "Quyết pháp của Thiên Long Tông." },
  { id: "van_thuy",     ten: "Vạn Thủy Tâm Kinh",       exp_bonus: 0.15, atk_bonus: 0.05, def_bonus: 0.20, mo_ta: "Tâm kinh huyền diệu, tăng phòng thủ và tu tốc." },
  { id: "ma_dao",       ten: "Huyết Ma Đại Pháp",        exp_bonus: 0.20, atk_bonus: 0.30, def_bonus:-0.10, mo_ta: "⚠️ Ma đạo công pháp — uy lực lớn, hao tâm tính." },
  { id: "hon_don_kinh", ten: "Hỗn Độn Thiên Địa Kinh",  exp_bonus: 0.25, atk_bonus: 0.25, def_bonus: 0.25, mo_ta: "🌀 Cổ kinh toàn diện vô song." },
  { id: "ngu_hanh",     ten: "Ngũ Hành Chân Kinh",       exp_bonus: 0.12, atk_bonus: 0.12, def_bonus: 0.12, mo_ta: "Chân kinh ngũ hành, cân bằng hoàn hảo." },
  { id: "am_duong",     ten: "Âm Dương Hợp Nhất Quyết", exp_bonus: 0.18, atk_bonus: 0.18, def_bonus: 0.10, mo_ta: "Quyết pháp dung hợp âm dương." },
  { id: "diet_tien",    ten: "Diệt Tiên Kiếm Kinh",     exp_bonus: 0.10, atk_bonus: 0.40, def_bonus:-0.05, mo_ta: "🗡️ Kiếm đạo tột đỉnh — ATK cực cao." },
];

const BI_PHAP = [
  { id: "hoa_long_phong",        ten: "Hỏa Long Phong",          loai: "tan_cong",  sat_thuong_pct: 2.5, hoi_chieu: 3, mo_ta: "Triệu hỏa long thiêu đốt kẻ địch. 250% ATK." },
  { id: "bang_vu",               ten: "Băng Vũ Thiên Hoa",       loai: "tan_cong",  sat_thuong_pct: 2.0, hoi_chieu: 2, mo_ta: "Mưa băng từ trời. 200% ATK." },
  { id: "than_loi",              ten: "Thần Lôi Kiếm Trận",      loai: "tan_cong",  sat_thuong_pct: 3.0, hoi_chieu: 4, mo_ta: "⚡ Sét thần chém xuống. 300% ATK." },
  { id: "kim_than",              ten: "Kim Thân Pháp Tướng",     loai: "phong_thu", giam_dame_pct: 0.5,  hoi_chieu: 3, mo_ta: "Kim thân bất hoại, giảm 50% sát thương." },
  { id: "hoi_phuc",              ten: "Linh Mộc Hồi Xuân",       loai: "hoi_phuc",  heal_pct: 0.4,       hoi_chieu: 3, mo_ta: "Hồi phục 40% HP tối đa." },
  { id: "tam_hoa",               ten: "Tam Hoa Tụ Đỉnh",         loai: "tan_cong",  sat_thuong_pct: 3.5, hoi_chieu: 5, mo_ta: "🌸 Đỉnh pháp tam hoa. 350% ATK." },
  { id: "huyet_sat",             ten: "Huyết Sát Đại Phong",     loai: "ma_dao",    sat_thuong_pct: 4.0, hoi_chieu: 6, tieu_hao_hp_pct: 0.10, mo_ta: "☠️ Ma pháp, -10% HP, 400% ATK." },
  { id: "thien_ha_de_nhat_kiem", ten: "Thiên Hạ Đệ Nhất Kiếm",  loai: "tan_cong",  sat_thuong_pct: 5.0, hoi_chieu: 7, mo_ta: "🗡️ Kiếm pháp vô song. 500% ATK." },
];

const VU_KHI = [
  { id: "kiem_go",        ten: "Kiếm Gỗ",             cap: 0,  atk: 5,     gia: 0,       mo_ta: "Kiếm gỗ thô sơ." },
  { id: "kiem_sat",       ten: "Kiếm Sắt",             cap: 1,  atk: 25,    gia: 100,     mo_ta: "Kiếm sắt thông thường." },
  { id: "kiem_dong",      ten: "Kiếm Đồng",            cap: 3,  atk: 80,    gia: 500,     mo_ta: "Kiếm đồng chắc chắn." },
  { id: "linh_kiem",      ten: "Linh Kiếm",            cap: 5,  atk: 200,   gia: 2000,    hieu_ung: "10% crit x2",       mo_ta: "✨ Kiếm linh tỏa sáng." },
  { id: "linh_thuong",    ten: "Linh Thương",          cap: 6,  atk: 280,   gia: 3000,    hieu_ung: "+10% tốc đánh",     mo_ta: "Thương linh nhanh nhẹn." },
  { id: "nhu_y_con",      ten: "Như Ý Côn",            cap: 8,  atk: 400,   gia: 5000,    hieu_ung: "+20% DEF",          mo_ta: "Côn pháp linh hoạt." },
  { id: "tien_kiem",      ten: "Tiên Kiếm",            cap: 10, atk: 800,   gia: 10000,   hieu_ung: "15% crit x2.5",     mo_ta: "⚔️ Tiên kiếm uy lực." },
  { id: "than_cung",      ten: "Thần Cung",            cap: 20, atk: 8000,  gia: 200000,  hieu_ung: "Xuyên giáp 30%",    mo_ta: "🏹 Thần cung xuyên mây." },
  { id: "than_kiem",      ten: "Thần Kiếm",            cap: 18, atk: 5000,  gia: 100000,  hieu_ung: "20% crit x3",       mo_ta: "🌟 Thần khí uy áp." },
  { id: "hong_mong_kiem", ten: "Hồng Mông Thần Kiếm",  cap: 30, atk: 50000, gia: 1000000, hieu_ung: "25% crit x4",       mo_ta: "🌌 Khai thiên lập địa." },
];

const BAO_BOI = [
  { id: "linh_tai",       ten: "Linh Thái Bình",      cap: 0,  atk: 0,    def: 20,   gia: 200,     mo_ta: "Bình linh phòng thủ." },
  { id: "loi_hoa_cau",    ten: "Lôi Hỏa Cầu",        cap: 3,  atk: 100,  def: 0,    gia: 1500,    hieu_ung: "20% gây thêm 50% ATK", mo_ta: "⚡🔥 Cầu lôi hỏa." },
  { id: "ho_than_kinh",   ten: "Hộ Thân Kính",        cap: 5,  atk: 0,    def: 150,  gia: 3000,    hieu_ung: "30% né tránh",          mo_ta: "Kính hộ thân." },
  { id: "tien_phu",       ten: "Tiên Phủ",             cap: 10, atk: 0,    def: 500,  gia: 20000,   hieu_ung: "Hồi 2% HP/lượt",       mo_ta: "Phủ linh tự hồi HP." },
  { id: "kien_long_giap", ten: "Kiên Long Giáp",       cap: 15, atk: 0,    def: 2000, gia: 80000,   hieu_ung: "Giảm 20% sát thương",   mo_ta: "🐉 Giáp vảy rồng bất hoại." },
  { id: "hong_mong_chu",  ten: "Hồng Mông Huyền Chu",  cap: 30, atk: 5000, def: 5000, gia: 2000000, hieu_ung: "Hấp thụ 30% ATK→HP",    mo_ta: "🌌 Châu báu khai thiên." },
];

const NGHE = {
  luyen_dan:  { ten: "Luyện Đan Sư",  emoji: "⚗️",  mo_ta: "Hái thảo, luyện đan dược phục hồi và tăng lực.",  bonus: { exp_bonus: 0.10 }, lenh: "`-luyen_dan` `-kiem_linh_thao` `-dung_dan`" },
  luyen_khi:  { ten: "Luyện Khí Sư",  emoji: "🔧",  mo_ta: "Rèn luyện vũ khí, nâng cấp sức mạnh chiến đấu.",  bonus: { atk_bonus: 0.05 }, lenh: "`-ren_luyen`" },
  phu_luc:    { ten: "Phù Lục Sư",    emoji: "📜",  mo_ta: "Vẽ phù lục tạo buff chiến đấu và phòng thủ.",     bonus: { def_bonus: 0.10 }, lenh: "`-ve_phu` `-dung_phu`" },
  an_sat:     { ten: "Ám Sát Giả",    emoji: "🗡️", mo_ta: "Crit cao, ám sát để đánh cắp linh thạch.",        bonus: { crit: 0.15 },      lenh: "`-am_sat @người`" },
  phong_thuy: { ten: "Phong Thủy Sư", emoji: "🧭",  mo_ta: "Bói vận mệnh, nhận buff ngẫu nhiên mỗi 6 giờ.",   bonus: { drop_bonus: 0.15 },lenh: "`-phong_thuy`" },
};

const BOSS_LIST = [
  { id: "ma_thu",      ten: "Ma Thú Rừng Tối",   emoji: "🐺", yeu_cau_cap:  1, hp:    500,     atk:    30,    def:   10,   exp:     200,   linh_thach:    50,   cooldown:   60 },
  { id: "thach_quan",  ten: "Thạch Quỷ",          emoji: "🪨", yeu_cau_cap:  3, hp:   2000,     atk:    80,    def:   40,   exp:     800,   linh_thach:   200,   cooldown:  120 },
  { id: "linh_xa",     ten: "Linh Xà Vương",      emoji: "🐍", yeu_cau_cap:  6, hp:   8000,     atk:   200,    def:  100,   exp:    3000,   linh_thach:   800,   cooldown:  180 },
  { id: "ma_long",     ten: "Ma Long Thiên Hỏa",  emoji: "🐉", yeu_cau_cap: 10, hp:  30000,     atk:   600,    def:  300,   exp:   15000,   linh_thach:  5000,   cooldown:  240 },
  { id: "tien_vuong",  ten: "Tiên Vương Cổ Mộ",   emoji: "👑", yeu_cau_cap: 18, hp: 200000,     atk:  5000,    def: 2000,   exp:  100000,   linh_thach: 30000,   cooldown:  360 },
  { id: "hon_don_thu", ten: "Hỗn Độn Thú",         emoji: "🌀", yeu_cau_cap: 30, hp: 5000000,    atk: 100000,   def: 50000,  exp: 5000000,   linh_thach: 500000,  cooldown: 1440 },
];

const DONG_PHU = [
  { id: "linh_son_dong",   ten: "Linh Sơn Động",       emoji: "🏔️", yeu_cau_cap:  1, exp_bonus: 0.20, atk_bonus: 0.00, def_bonus: 0.00, gia_thue:   1000, mo_ta: "+20% EXP tu luyện." },
  { id: "hoa_van_dong",    ten: "Hỏa Vân Động",        emoji: "🌋", yeu_cau_cap: 10, exp_bonus: 0.10, atk_bonus: 0.30, def_bonus: 0.00, gia_thue:  10000, mo_ta: "+30% ATK." },
  { id: "bang_phong_dong", ten: "Băng Phong Động",     emoji: "❄️", yeu_cau_cap: 10, exp_bonus: 0.10, atk_bonus: 0.00, def_bonus: 0.30, gia_thue:  10000, mo_ta: "+30% DEF." },
  { id: "tien_canh_dong",  ten: "Tiên Cảnh Động Phủ",  emoji: "🌸", yeu_cau_cap: 20, exp_bonus: 0.40, atk_bonus: 0.20, def_bonus: 0.20, gia_thue: 100000, mo_ta: "Toàn diện nâng cao." },
];

const TRUYEN_THUA_LIST = [
  { id: "thien_long_truyen", ten: "Thiên Long Truyền Thừa", yeu_cau_cap: 14, cong_phap: "thien_long",   bi_phap: "hoa_long_phong",        linh_thach:  50000, emoji: "🐉", tam_ma_penalty: 0,  mo_ta: "Bí kíp Thiên Long Tông." },
  { id: "van_thuy_truyen",   ten: "Vạn Thủy Truyền Thừa",  yeu_cau_cap: 14, cong_phap: "van_thuy",     bi_phap: "bang_vu",               linh_thach:  50000, emoji: "💧", tam_ma_penalty: 0,  mo_ta: "Bí kíp Thủy Tông." },
  { id: "ma_dao_truyen",     ten: "Ma Đạo Truyền Thừa",    yeu_cau_cap: 18, cong_phap: "ma_dao",       bi_phap: "huyet_sat",             linh_thach:  80000, emoji: "😈", tam_ma_penalty: 30, mo_ta: "⚠️ Di pháp Ma Tông. Tâm ma -30." },
  { id: "hon_don_truyen",    ten: "Hỗn Độn Cổ Truyền",     yeu_cau_cap: 30, cong_phap: "hon_don_kinh", bi_phap: "tam_hoa",               linh_thach: 500000, emoji: "🌀", tam_ma_penalty: 0,  mo_ta: "🌌 Di bảo khai thiên lập địa." },
  { id: "kiem_dao_truyen",   ten: "Kiếm Đạo Truyền Thừa",  yeu_cau_cap: 22, cong_phap: "diet_tien",    bi_phap: "thien_ha_de_nhat_kiem", linh_thach: 200000, emoji: "🗡️", tam_ma_penalty: 0,  mo_ta: "🗡️ Kiếm Thánh di pháp." },
];

const GOI_DONATE = [
  { id: "goi_1", ten: "Gói Nhỏ",  emoji: "💠", mo_ta: "10,000 Linh Thạch",             linh_thach:  10000, gia_vnd:  "5,000đ", bonus: null },
  { id: "goi_2", ten: "Gói Vừa",  emoji: "💎", mo_ta: "30,000 Linh Thạch",             linh_thach:  30000, gia_vnd: "10,000đ", bonus: null },
  { id: "goi_3", ten: "Gói Lớn",  emoji: "🌟", mo_ta: "100,000 LT + Buff Huyết Mạch", linh_thach: 100000, gia_vnd: "20,000đ", bonus: "chuyen_hoa_x3" },
  { id: "goi_4", ten: "Gói Đại",  emoji: "👑", mo_ta: "500,000 LT + Tiên Kiếm",       linh_thach: 500000, gia_vnd: "50,000đ", bonus: "tien_kiem" },
];

const CP_GIA = { thap_huyen: 0, ngu_hanh: 5000, thien_long: 20000, van_thuy: 20000, am_duong: 50000, ma_dao: 30000, hon_don_kinh: 500000, diet_tien: 300000 };
const BP_GIA = { hoa_long_phong: 5000, bang_vu: 5000, than_loi: 20000, kim_than: 15000, hoi_phuc: 8000, tam_hoa: 50000, huyet_sat: 30000, thien_ha_de_nhat_kiem: 500000 };

// ════════════════════════════════════════════════
//  DỮ LIỆU: NGHỀ
// ════════════════════════════════════════════════

const LINH_THAO = [
  { id: "linh_chi",     ten: "Linh Chi",        emoji: "🍄",  yeu_cau_cap:  0, mo_ta: "Nấm linh chi thông dụng." },
  { id: "hoa_linh",     ten: "Hoa Linh Sen",     emoji: "🪷",  yeu_cau_cap:  5, mo_ta: "Sen linh nở trên vách núi." },
  { id: "long_huyet",   ten: "Long Huyết Thảo",  emoji: "🌿",  yeu_cau_cap: 10, mo_ta: "Thảo dược dưỡng khí mạnh." },
  { id: "thien_can",    ten: "Thiên Linh Căn",   emoji: "🌱",  yeu_cau_cap: 20, mo_ta: "Thiên địa tinh hoa." },
  { id: "vong_hon_hoa", ten: "Vong Hồn Hoa",     emoji: "🌺",  yeu_cau_cap: 30, mo_ta: "Hoa khai nơi âm khí nặng." },
];

const DAN_DUOC = [
  { id: "hoi_phuc_dan",    ten: "Hồi Phục Đan",   emoji: "💊", cong_thuc: { linh_chi: 3 },                    phi: 100,   yeu_cau_cap:  0, hieu_ung: { loai: "heal",      gia_tri: 0.30, thoi_gian: 0    }, mo_ta: "Hồi 30% HP tối đa." },
  { id: "tu_toc_dan",      ten: "Tu Tốc Đan",     emoji: "⚗️", cong_thuc: { linh_chi: 5, hoa_linh: 2 },       phi: 500,   yeu_cau_cap:  3, hieu_ung: { loai: "exp_bonus", gia_tri: 0.50, thoi_gian: 3600 }, mo_ta: "+50% EXP trong 1 giờ." },
  { id: "cuong_the_dan",   ten: "Cường Thể Đan",  emoji: "💪", cong_thuc: { long_huyet: 3, hoa_linh: 3 },     phi: 2000,  yeu_cau_cap:  8, hieu_ung: { loai: "atk_bonus", gia_tri: 0.30, thoi_gian: 1800 }, mo_ta: "+30% ATK trong 30 phút." },
  { id: "kim_than_dan",    ten: "Kim Thân Đan",   emoji: "🛡️", cong_thuc: { long_huyet: 5, thien_can: 2 },   phi: 5000,  yeu_cau_cap: 15, hieu_ung: { loai: "def_bonus", gia_tri: 0.40, thoi_gian: 1800 }, mo_ta: "+40% DEF trong 30 phút." },
  { id: "truong_sinh_dan", ten: "Trường Sinh Đan", emoji: "✨", cong_thuc: { thien_can: 5, vong_hon_hoa: 3 }, phi: 20000, yeu_cau_cap: 25, hieu_ung: { loai: "heal",      gia_tri: 1.00, thoi_gian: 0    }, mo_ta: "Hồi phục toàn bộ HP." },
];

const PHU_LUC_DATA = [
  { id: "ho_than_phu", ten: "Hộ Thân Phù",   emoji: "🔵", phi: 500,   yeu_cau_cap:  0, hieu_ung: { loai: "def_bonus", gia_tri: 0.20, thoi_gian: 1800 }, mo_ta: "+20% DEF trong 30 phút." },
  { id: "sat_phu",     ten: "Sát Phong Phù", emoji: "🔴", phi: 800,   yeu_cau_cap:  5, hieu_ung: { loai: "atk_bonus", gia_tri: 0.25, thoi_gian: 1800 }, mo_ta: "+25% ATK trong 30 phút." },
  { id: "toc_phu",     ten: "Tu Tốc Phù",    emoji: "🟡", phi: 1000,  yeu_cau_cap: 10, hieu_ung: { loai: "exp_bonus", gia_tri: 0.40, thoi_gian: 3600 }, mo_ta: "+40% EXP trong 1 giờ." },
  { id: "thien_phu",   ten: "Thiên Địa Phù", emoji: "🌀", phi: 10000, yeu_cau_cap: 20, hieu_ung: { loai: "all_bonus", gia_tri: 0.25, thoi_gian: 3600 }, mo_ta: "+25% ATK/DEF/EXP trong 1 giờ." },
];

const REN_LUYEN_CAP = [
  { cap: 1, phi:    500, vat_lieu: { linh_chi: 2 },                   atk_bonus: 0.05, mo_ta: "+5% ATK"    },
  { cap: 2, phi:   1500, vat_lieu: { linh_chi: 5 },                   atk_bonus: 0.10, mo_ta: "+10% ATK"   },
  { cap: 3, phi:   4000, vat_lieu: { hoa_linh: 3 },                   atk_bonus: 0.18, mo_ta: "+18% ATK"   },
  { cap: 4, phi:  10000, vat_lieu: { long_huyet: 3 },                 atk_bonus: 0.28, mo_ta: "+28% ATK"   },
  { cap: 5, phi:  30000, vat_lieu: { thien_can: 2 },                  atk_bonus: 0.40, mo_ta: "+40% ATK — Tinh Luyện" },
  { cap: 6, phi:  80000, vat_lieu: { thien_can: 5 },                  atk_bonus: 0.55, mo_ta: "+55% ATK — Thần Binh" },
  { cap: 7, phi: 200000, vat_lieu: { vong_hon_hoa: 3 },               atk_bonus: 0.75, mo_ta: "+75% ATK — Thiên Khí" },
  { cap: 8, phi: 500000, vat_lieu: { vong_hon_hoa: 5, thien_can: 5 }, atk_bonus: 1.00, mo_ta: "+100% ATK — Vô Song"  },
];

const PHONG_THUY_VAN = [
  { ten: "Đại Cát",     emoji: "🌟", hieu_ung: { loai: "exp_bonus", gia_tri:  0.60, thoi_gian: 7200 }, mo_ta: "+60% EXP trong 2 giờ!", rate: 10 },
  { ten: "Tiểu Cát",    emoji: "✨", hieu_ung: { loai: "exp_bonus", gia_tri:  0.30, thoi_gian: 3600 }, mo_ta: "+30% EXP trong 1 giờ.", rate: 35 },
  { ten: "Bình Thường", emoji: "😐", hieu_ung: null,                                                    mo_ta: "Không điềm lành hay dữ.", rate: 30 },
  { ten: "Tiểu Hung",   emoji: "☁️", hieu_ung: { loai: "exp_bonus", gia_tri: -0.10, thoi_gian: 1800 }, mo_ta: "-10% EXP trong 30 phút.", rate: 15 },
  { ten: "Đại Hung",    emoji: "💀", hieu_ung: { loai: "atk_bonus", gia_tri: -0.15, thoi_gian: 1800 }, mo_ta: "-15% ATK trong 30 phút.", rate: 10 },
];

// ════════════════════════════════════════════════
//  HELPER FUNCTIONS
// ════════════════════════════════════════════════
const fmt = (n) => { n = Number(n); if (n>=1e9) return (n/1e9).toFixed(2)+"tỷ"; if (n>=1e6) return (n/1e6).toFixed(2)+"tr"; if (n>=1e3) return (n/1e3).toFixed(1)+"k"; return n.toString(); };
const getCG = (cap) => CANH_GIOI[cap] || CANH_GIOI[CANH_GIOI.length-1];
const pBar = (pct) => "█".repeat(Math.floor(pct/10)) + "░".repeat(10-Math.floor(pct/10));
const fTime = (s) => { const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60; return h>0?`${h}h ${m}p`:m>0?`${m}p ${sec}s`:`${sec}s`; };
const embedClr = (cap) => cap>=38?0xFFD700:cap>=30?0x9B59B6:cap>=22?0xE74C3C:cap>=14?0x3498DB:cap>=10?0x2ECC71:0x95A5A6;
const randomLC = () => { const k=Object.keys(LINH_CAN); return k[Math.floor(Math.random()*k.length)]; };
const randomHM = () => { let r=Math.random()*100,c=0; for (const [k,v] of Object.entries(HUYET_MACH)){c+=v.rate;if(r<c)return k;} return "pham"; };
const getTamMa = (v) => v>=80?{emoji:"😇",ten:"Nhân Đạo",mo_ta:"+15% EXP, +10% DEF"}:v>=40?{emoji:"😐",ten:"Trung Dung",mo_ta:"Không hiệu ứng đặc biệt"}:v>=0?{emoji:"😈",ten:"Ma Đạo",mo_ta:"+20% ATK, -10% DEF"}:{emoji:"👿",ten:"Ác Ma",mo_ta:"+35% ATK, -20% DEF"};

function getBuff(p, loai) {
  const b = (p.buff_active||{})[loai];
  if (!b || Date.now() > b.het_han) return 0;
  return b.gia_tri;
}

async function apBuff(uid, loai, gia_tri, thoi_gian) {
  const r = await db("SELECT buff_active FROM players WHERE user_id=$1",[uid]);
  const buff = r.rows[0]?.buff_active || {};
  buff[loai] = { gia_tri, het_han: Date.now() + thoi_gian*1000 };
  await db("UPDATE players SET buff_active=$1 WHERE user_id=$2",[JSON.stringify(buff),uid]);
}

function buffStatus(p) {
  const buff = p.buff_active || {}, active = [];
  const labels = { atk_bonus:"⚔️ ATK", def_bonus:"🛡️ DEF", exp_bonus:"📈 EXP", all_bonus:"🌀 Tất cả" };
  for (const [k,v] of Object.entries(buff)) {
    if (Date.now() < v.het_han) {
      const con = Math.ceil((v.het_han-Date.now())/1000);
      active.push(`${labels[k]||k} ${v.gia_tri>0?"+":""}${Math.round(v.gia_tri*100)}% còn ${fTime(con)}`);
    }
  }
  return active.length ? active.join("\n") : "Không có buff.";
}

function tinhCS(p) {
  const cg = getCG(p.canh_gioi);
  const lc = LINH_CAN[p.linh_can] || LINH_CAN.moc;
  const hm = HUYET_MACH[p.huyet_mach] || HUYET_MACH.pham;
  const cp = CONG_PHAP.find(c=>c.id===p.cong_phap) || CONG_PHAP[0];
  const ng = NGHE[p.nghe];
  const tm = p.tam_ma || 100;
  const vkCap = REN_LUYEN_CAP.find(r=>r.cap===(p.vu_khi_cap||0));
  let ta=1,td=1,te=1;
  if (tm>=80) { te=1.15; td=1.10; }
  else if (tm<0) { ta=1.35; td=0.80; }
  else if (tm<40) { ta=1.20; td=0.90; }
  const bAtk = 1 + getBuff(p,"atk_bonus");
  const bDef = 1 + getBuff(p,"def_bonus");
  const bExp = 1 + getBuff(p,"exp_bonus");
  const rn = vkCap ? vkCap.atk_bonus : 0;
  return {
    atk: Math.floor(cg.atk_base * hm.multiplier * (1+lc.bonus_atk) * (1+cp.atk_bonus) * ta * (ng?.bonus?.atk_bonus?1+ng.bonus.atk_bonus:1) * (1+rn) * bAtk),
    def: Math.floor(cg.def_base * hm.multiplier * (1+lc.bonus_def) * (1+cp.def_bonus) * td * (ng?.bonus?.def_bonus?1+ng.bonus.def_bonus:1) * bDef),
    hp_max: Math.floor(cg.hp_base * hm.multiplier),
    exp_rate: (1+lc.bonus_exp)*(1+cp.exp_bonus)*te*(ng?.bonus?.exp_bonus?1+ng.bonus.exp_bonus:1)*bExp,
  };
}

function calcEXP(p, giay) { return Math.floor(2 * tinhCS(p).exp_rate * giay); }

// ════════════════════════════════════════════════
//  COMMANDS
// ════════════════════════════════════════════════
const COMMANDS = new Map();
function reg(name, aliases, fn) { COMMANDS.set(name, fn); aliases.forEach(a=>COMMANDS.set(a, fn)); }

// ── bat_dau ───────────────────────────────────────
reg("bat_dau", ["batdau","bd","start"], async (msg) => {
  const uid = msg.author.id, uname = msg.author.username;
  const ex = await db("SELECT user_id FROM players WHERE user_id=$1",[uid]);
  if (ex.rows.length) return msg.reply("⚠️ Thiên tư đã khai mở rồi! Dùng `-thong_tin` xem.");
  const lc_key = randomLC(), hm_key = randomHM();
  const lc = LINH_CAN[lc_key], hm = HUYET_MACH[hm_key];
  await db("INSERT INTO players(user_id,username,linh_can,huyet_mach,hp,hp_max)VALUES($1,$2,$3,$4,100,100)",[uid,uname,lc_key,hm_key]);
  const lcMoTa = { kim:"Thiên về chinh phạt, ATK và DEF vượt trội.",moc:"Tu luyện nhanh hơn người.",thuy:"Dẻo dai bất khuất, DEF và EXP ổn định.",hoa:"Bùng nổ sát thương — ATK cực cao!",tho:"Phòng thủ kiên cố, khó bị tiêu diệt.",hon_don:"🌀 Thiên tư cực hiếm, toàn diện vô song!",am:"Huyền bí khó lường.",duong:"Rực rỡ như mặt trời, tu tiên thuận lợi.",thunder:"⚡ Sấm sét bùng nổ — ATK tột đỉnh!",phong:"Linh hoạt tựa gió, tu luyện nhanh nhất." }[lc_key]||"Linh căn kỳ đặc.";
  return msg.reply({embeds:[new EmbedBuilder().setTitle("🌌 Khai Mở Thiên Tư — Tu Tiên Bắt Đầu!").setColor(0x00FF88).setDescription(
    `Trời đất khai mở, linh khí quy tụ...\n**${uname}** bước vào con đường tu tiên!\n\n━━━━━━━━━━━━━━━━━━━━\n${lc.emoji} **Linh Căn: ${lc.ten}**\n> ${lcMoTa}\n\n${hm.emoji} **Huyết Mạch: ${hm.ten}**\n> Nhân toàn bộ chỉ số x**${hm.multiplier}**\n\n━━━━━━━━━━━━━━━━━━━━\n*Linh căn & huyết mạch là thiên mệnh, không thể đổi!*\n\n**Tiếp theo:**\n› \`-nghe xem\` — Chọn nghề nghiệp\n› \`-tu_luyen bat_dau\` — Bắt đầu tu luyện\n› \`-huong_dan\` — Xem tất cả lệnh`
  ).setFooter({text:"Hành trình vạn dặm bắt đầu từ một bước"})]});
});

// ── thong_tin ─────────────────────────────────────
reg("thong_tin", ["tt","info","profile"], async (msg) => {
  const target = msg.mentions.users.first() || msg.author;
  const r = await db("SELECT * FROM players WHERE user_id=$1",[target.id]);
  if (!r.rows.length) return msg.reply(`❌ **${target.username}** chưa bắt đầu! Dùng \`-bat_dau\`.`);
  const p = r.rows[0];
  const cg = getCG(p.canh_gioi), next = CANH_GIOI[p.canh_gioi+1];
  const lc = LINH_CAN[p.linh_can], hm = HUYET_MACH[p.huyet_mach];
  const cp = CONG_PHAP.find(c=>c.id===p.cong_phap)||CONG_PHAP[0];
  const ng = NGHE[p.nghe], tm = getTamMa(p.tam_ma), cs = tinhCS(p);
  const vk = VU_KHI.find(v=>v.id===p.vu_khi), vkCap = p.vu_khi_cap||0;
  const exp = Number(p.exp), pct = next?Math.min(100,Math.floor(exp/next.exp_can*100)):100;
  let tu_str = ""; if (p.dang_tu){const el=Math.floor((Date.now()-Number(p.tu_bat_dau))/1000);tu_str=`\n⏱️ Đang tu: **${fTime(el)}**`;}
  return msg.reply({embeds:[new EmbedBuilder()
    .setTitle(`${cg.ten} — ${target.username}`).setColor(embedClr(p.canh_gioi)).setThumbnail(target.displayAvatarURL())
    .addFields(
      {name:"📊 Cảnh Giới",  value:`**${cg.ten}** (Tầng ${p.canh_gioi})\n${pBar(pct)} ${pct}%\n${fmt(exp)} / ${next?fmt(next.exp_can):"MAX"}${tu_str}`,inline:false},
      {name:"⚔️ Chiến Lực", value:`❤️ **${fmt(p.hp)}/${fmt(cs.hp_max)}**\n⚔️ **${fmt(cs.atk)}**\n🛡️ **${fmt(cs.def)}**`,inline:true},
      {name:"🌟 Thiên Tư",  value:`${lc.emoji} ${lc.ten}\n${hm.emoji} ${hm.ten}\n${tm.emoji} ${tm.ten} (${p.tam_ma})`,inline:true},
      {name:"📖 Tu Luyện",  value:`${cp.ten}\n${ng.emoji} ${ng.ten}\n🗡️ ${vk?vk.ten:"?"}${vkCap>0?` +${vkCap}⬆️`:""}`,inline:true},
      {name:"💎 Tài Sản",   value:`💠 **${fmt(p.linh_thach)}**\n⚔️ ${p.pvp_wins}W/${p.pvp_losses}L`,inline:true},
      {name:"🏯 Bang Hội",  value:p.bang_hoi||"Chưa gia nhập",inline:true},
      {name:"✨ Buff",       value:buffStatus(p),inline:false},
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
    return msg.reply({embeds:[new EmbedBuilder().setTitle("🧘 Bắt Đầu Tu Luyện").setColor(0x00BFFF).setDescription(`**${msg.author.username}** vào thiền định.\nEXP tích lũy thực — không cần online!\nDùng \`-tu_luyen thu_thap\` bất kỳ lúc nào.`)]});
  }
  if (hd==="dung"||hd==="stop") {
    if (!p.dang_tu) return msg.reply("⚠️ Chưa bắt đầu tu luyện!");
    const giay = Math.floor((Date.now()-Number(p.tu_bat_dau))/1000);
    const exp_nhan = calcEXP(p, giay);
    await db("UPDATE players SET dang_tu=FALSE,exp=exp+$1 WHERE user_id=$2",[exp_nhan,uid]);
    return msg.reply(`🛑 Dừng tu luyện. Nhận **+${fmt(exp_nhan)} EXP** trong ${fTime(giay)}.`);
  }
  // thu_thap (default)
  if (!p.dang_tu) return msg.reply("⚠️ Chưa tu luyện! Dùng `-tu_luyen bat_dau`.");
  const giay = Math.floor((Date.now()-Number(p.tu_bat_dau))/1000);
  if (giay<60) return msg.reply(`⏳ Cần ít nhất 1 phút. Còn **${60-giay}s**.`);
  const exp_nhan = calcEXP(p, giay);
  let new_exp = Number(p.exp)+exp_nhan, new_cap = p.canh_gioi, dp = [];
  while (true) { const nx=CANH_GIOI[new_cap+1]; if(!nx||new_exp<nx.exp_can) break; new_cap++; dp.push(`✨ **Đột Phá** → **${CANH_GIOI[new_cap].ten}**!`); }
  const {hp_max} = tinhCS({...p,canh_gioi:new_cap});
  await db("UPDATE players SET exp=$1,canh_gioi=$2,dang_tu=TRUE,tu_bat_dau=$3,hp_max=$4,hp=LEAST(hp,$4) WHERE user_id=$5",[new_exp,new_cap,Date.now(),hp_max,uid]);
  const cg=getCG(new_cap),nx2=CANH_GIOI[new_cap+1],pct=nx2?Math.min(100,Math.floor(new_exp/nx2.exp_can*100)):100;
  const e = new EmbedBuilder().setTitle("⚡ Thu Thập EXP").setColor(dp.length?0xFFD700:embedClr(new_cap))
    .addFields({name:"⏱️ Thời gian",value:fTime(giay),inline:true},{name:"✨ EXP",value:`+${fmt(exp_nhan)}`,inline:true},{name:"📊 Cảnh giới",value:`**${cg.ten}**\n${pBar(pct)} ${pct}%`,inline:false});
  if (dp.length) e.setDescription(dp.join("\n"));
  return msg.reply({embeds:[e]});
});

// ── danh_boss ─────────────────────────────────────
reg("danh_boss", ["boss","db"], async (msg, args) => {
  const uid = msg.author.id;
  if (!args[0]||args[0]==="list"||args[0]==="ds") {
    const e = new EmbedBuilder().setTitle("👾 Danh Sách Boss").setColor(0xE74C3C).setDescription("Dùng `-danh_boss <id>` để thách đấu\n━━━━━━━━━━━━━━━━━━━━");
    BOSS_LIST.forEach(b=>e.addFields({name:`${b.emoji} ${b.ten} | \`${b.id}\``,value:`Tầng **${b.yeu_cau_cap}** | ❤️${fmt(b.hp)} ⚔️${fmt(b.atk)} | 🏆+${fmt(b.exp)}EXP +${fmt(b.linh_thach)}💠 | ⏱️CD ${b.cooldown}ph`,inline:false}));
    return msg.reply({embeds:[e]});
  }
  const boss = BOSS_LIST.find(b=>b.id===args[0].toLowerCase());
  if (!boss) return msg.reply(`❌ Không tìm thấy boss \`${args[0]}\`. Dùng \`-boss list\`.`);
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  const p = r.rows[0];
  if (p.canh_gioi<boss.yeu_cau_cap) return msg.reply(`❌ Cần **${getCG(boss.yeu_cau_cap).ten}**!`);
  const cds = p.boss_cooldown||{}, last = cds[boss.id]||0, el=(Date.now()-last)/60000;
  if (el<boss.cooldown) return msg.reply(`⏳ Boss hồi phục. Còn **${Math.ceil(boss.cooldown-el)} phút**!`);
  const {atk,def} = tinhCS(p), hp_p = Number(p.hp_max);
  const kq = simBoss(atk,def,hp_p,boss); cds[boss.id] = Date.now();
  if (kq.thang) {
    const ntm = p.cong_phap==="ma_dao"?Math.max(-100,p.tam_ma-5):p.tam_ma;
    await db("UPDATE players SET exp=exp+$1,linh_thach=linh_thach+$2,boss_cooldown=$3,tam_ma=$4 WHERE user_id=$5",[boss.exp,boss.linh_thach,JSON.stringify(cds),ntm,uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`⚔️ Chiến Thắng! ${boss.emoji} ${boss.ten}`).setColor(0xFFD700)
      .setDescription(`**${msg.author.username}** đánh bại!\n\n${kq.log.slice(0,4).join("\n")}`)
      .addFields({name:"🏆 Phần thưởng",value:`+${fmt(boss.exp)} EXP\n+${fmt(boss.linh_thach)} 💠`,inline:true},{name:"📊 Tổng dame",value:fmt(kq.td),inline:true},{name:"❤️ HP còn",value:`${fmt(Math.max(0,kq.hp_cuoi))}/${fmt(hp_p)}`,inline:true})
      .setFooter({text:`${kq.luot} lượt`})]});
  }
  await db("UPDATE players SET hp=$1,boss_cooldown=$2 WHERE user_id=$3",[Math.floor(hp_p*0.1),JSON.stringify(cds),uid]);
  return msg.reply({embeds:[new EmbedBuilder().setTitle(`💀 Thất Bại! ${boss.emoji} ${boss.ten}`).setColor(0xFF0000).setDescription(`**${msg.author.username}** bị đánh bại!\n\n${kq.log.slice(0,4).join("\n")}\n\n*HP còn 10%, tu luyện thêm!*`)]});
});
function simBoss(ap,dp,hp_p,boss){let hp=hp_p,hb=boss.hp,l=0,td=0,log=[];while(hp>0&&hb>0&&l<50){l++;let d=Math.max(1,ap-Math.floor(boss.def*0.5));const c=Math.random()<0.15;if(c)d=Math.floor(d*2);hb-=d;td+=d;log.push(`Lượt ${l}: **${fmt(d)}**${c?" ✨CRIT":""} | Boss: ${fmt(Math.max(0,hb))}`);if(hb<=0)break;let db2=Math.max(1,boss.atk-Math.floor(dp*0.5));hp-=db2;log.push(`→ Boss: **${fmt(db2)}** | HP: ${fmt(Math.max(0,hp))}`);}return {thang:hb<=0,log,td,hp_cuoi:hp,luot:l};}

// ── pvp ───────────────────────────────────────────
reg("pvp", ["ty_thi","dau"], async (msg, args) => {
  const uid = msg.author.id, target = msg.mentions.users.first();
  if (!target) return msg.reply("❌ `-pvp @người_chơi`");
  if (target.id===uid||target.bot) return msg.reply("❌ Không hợp lệ!");
  const [r1,r2] = await Promise.all([db("SELECT * FROM players WHERE user_id=$1",[uid]),db("SELECT * FROM players WHERE user_id=$1",[target.id])]);
  if (!r1.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  if (!r2.rows.length) return msg.reply(`❌ **${target.username}** chưa bắt đầu!`);
  const p1=r1.rows[0],p2=r2.rows[0];
  if (Math.abs(p1.canh_gioi-p2.canh_gioi)>10) return msg.reply("⚠️ Chênh cảnh giới quá lớn!");
  const s1=tinhCS(p1),s2=tinhCS(p2),kq=simPvP(s1,s2);
  const [wid,lid,wn,ln,,llt] = kq.winner===1?[uid,target.id,msg.author.username,target.username,Number(p1.linh_thach),Number(p2.linh_thach)]:[target.id,uid,target.username,msg.author.username,Number(p2.linh_thach),Number(p1.linh_thach)];
  const cuop = Math.floor(llt*0.05);
  await Promise.all([db("UPDATE players SET pvp_wins=pvp_wins+1,linh_thach=linh_thach+$1 WHERE user_id=$2",[cuop,wid]),db("UPDATE players SET pvp_losses=pvp_losses+1,linh_thach=GREATEST(0,linh_thach-$1) WHERE user_id=$2",[cuop,lid])]);
  return msg.reply({embeds:[new EmbedBuilder().setTitle(`⚔️ Tỷ Thí`).setColor(kq.winner===1?0xFFD700:0xFF6B6B)
    .setDescription(`**🏆 ${wn}** chiến thắng!\n\n${kq.log.slice(0,6).join("\n")}`)
    .addFields({name:`👤 ${msg.author.username}`,value:`${getCG(p1.canh_gioi).ten}\n⚔️${fmt(s1.atk)} 🛡️${fmt(s1.def)}`,inline:true},{name:"VS",value:"⚔️",inline:true},{name:`👤 ${target.username}`,value:`${getCG(p2.canh_gioi).ten}\n⚔️${fmt(s2.atk)} 🛡️${fmt(s2.def)}`,inline:true},{name:"💰 Kết quả",value:`**${wn}** đoạt **${fmt(cuop)} 💠** của **${ln}**`,inline:false})
    .setFooter({text:`${kq.luot} lượt`})]});
});
function simPvP(s1,s2){let h1=s1.hp_max,h2=s2.hp_max,l=0,log=[];while(h1>0&&h2>0&&l<30){l++;const d1=Math.max(1,s1.atk-Math.floor(s2.def*0.4)),c1=Math.random()<0.15,a1=c1?Math.floor(d1*2):d1;h2-=a1;log.push(`Lượt ${l}: P1 **${fmt(a1)}**${c1?" ✨":""}. HP P2: ${fmt(Math.max(0,h2))}`);if(h2<=0)break;const d2=Math.max(1,s2.atk-Math.floor(s1.def*0.4)),c2=Math.random()<0.15,a2=c2?Math.floor(d2*2):d2;h1-=a2;log.push(`→ P2 **${fmt(a2)}**${c2?" ✨":""}. HP P1: ${fmt(Math.max(0,h1))}`);}return {winner:h1>h2?1:2,log,luot:l};}

// ── shop ──────────────────────────────────────────
reg("shop", ["cua_hang"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"").toLowerCase();
  if (!sub||sub==="xem"||["vu_khi","bao_boi","cong_phap","bi_phap"].includes(sub)) {
    const loai = ["vu_khi","bao_boi","cong_phap","bi_phap"].includes(sub)?sub:"vu_khi";
    const MAP = { vu_khi:{items:VU_KHI,title:"⚔️ Shop Vũ Khí"},bao_boi:{items:BAO_BOI,title:"💎 Shop Bảo Bối"},cong_phap:{items:CONG_PHAP,title:"📖 Shop Công Pháp"},bi_phap:{items:BI_PHAP,title:"✨ Shop Bí Pháp"} };
    const {items,title} = MAP[loai];
    const em = new EmbedBuilder().setTitle(title).setColor(0xF39C12).setDescription(`\`-shop mua ${loai} <id>\` để mua\n━━━━━━━━━━━━━━━━━━━━`);
    for (const i of items) {
      let v = loai==="vu_khi"?`\`${i.id}\` Tầng:${i.cap} ⚔️+${fmt(i.atk)} 💠${fmt(i.gia)}${i.hieu_ung?` | ✨${i.hieu_ung}`:""}\n${i.mo_ta}`
             : loai==="bao_boi"?`\`${i.id}\` Tầng:${i.cap} ⚔️+${i.atk} 🛡️+${i.def} 💠${fmt(i.gia)}${i.hieu_ung?` | ✨${i.hieu_ung}`:""}\n${i.mo_ta}`
             : loai==="cong_phap"?`\`${i.id}\` 📈+${Math.round(i.exp_bonus*100)}% ⚔️+${Math.round(i.atk_bonus*100)}% 🛡️+${Math.round(i.def_bonus*100)}%\n${i.mo_ta}`
             : `\`${i.id}\` CD:${i.hoi_chieu}lượt | ${i.mo_ta}`;
      em.addFields({name:i.ten,value:v,inline:false});
    }
    return msg.reply({embeds:[em]});
  }
  if (sub==="mua") {
    const loai=(args[1]||"").toLowerCase(), iid=(args[2]||"").toLowerCase();
    if (!loai||!iid) return msg.reply("❌ `-shop mua <loai> <id>`");
    const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
    if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
    const p = r.rows[0]; let item;
    if (loai==="vu_khi") item=VU_KHI.find(i=>i.id===iid);
    else if (loai==="bao_boi") item=BAO_BOI.find(i=>i.id===iid);
    else if (loai==="cong_phap") item=CONG_PHAP.find(i=>i.id===iid);
    else if (loai==="bi_phap") item=BI_PHAP.find(i=>i.id===iid);
    if (!item) return msg.reply(`❌ Không tìm thấy \`${iid}\`.`);
    if (loai==="cong_phap") { const gia=CP_GIA[item.id]||10000; if(p.cong_phap===item.id)return msg.reply("⚠️ Đã sở hữu!"); if(Number(p.linh_thach)<gia)return msg.reply(`❌ Cần **${fmt(gia)} 💠**!`); await db("UPDATE players SET cong_phap=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[item.id,gia,uid]); return msg.reply(`✅ Học **${item.ten}**! -${fmt(gia)} 💠.`); }
    if (loai==="bi_phap") { const gia=BP_GIA[item.id]||10000,bp=p.bi_phap||[]; if(bp.includes(item.id))return msg.reply("⚠️ Đã sở hữu!"); if(bp.length>=8)return msg.reply("❌ Tối đa 8 bí pháp!"); if(Number(p.linh_thach)<gia)return msg.reply(`❌ Cần **${fmt(gia)} 💠**!`); await db("UPDATE players SET bi_phap=array_append(bi_phap,$1),linh_thach=linh_thach-$2 WHERE user_id=$3",[item.id,gia,uid]); return msg.reply(`✅ Học **${item.ten}**! -${fmt(gia)} 💠.`); }
    if (p.canh_gioi<item.cap) return msg.reply(`❌ Cần tầng **${item.cap}**!`);
    if (Number(p.linh_thach)<item.gia) return msg.reply(`❌ Cần **${fmt(item.gia)} 💠**!`);
    if (loai==="vu_khi") { await db("UPDATE players SET vu_khi=$1,linh_thach=linh_thach-$2,vu_khi_cap=0 WHERE user_id=$3",[item.id,item.gia,uid]); return msg.reply(`✅ Trang bị **${item.ten}**! Dùng \`-ren_luyen\` để nâng cấp!`); }
    const bb=p.bao_boi||[]; if(bb.includes(item.id))return msg.reply("⚠️ Đã sở hữu!"); if(bb.length>=8)return msg.reply("❌ Tối đa 8 bảo bối!"); await db("UPDATE players SET bao_boi=array_append(bao_boi,$1),linh_thach=linh_thach-$2 WHERE user_id=$3",[item.id,item.gia,uid]); return msg.reply(`✅ Mua **${item.ten}**! -${fmt(item.gia)} 💠.`);
  }
  return msg.reply("📦 `-shop vu_khi` | `-shop bao_boi` | `-shop cong_phap` | `-shop bi_phap`");
});

// ══════════════════════════════════════════════════
//  NGHỀ: LUYỆN ĐAN SƯ
// ══════════════════════════════════════════════════

reg("luyen_dan", ["ld","alchemy"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  const p = r.rows[0];
  if (p.nghe!=="luyen_dan") return msg.reply("❌ Lệnh này chỉ dành cho **⚗️ Luyện Đan Sư**!\nĐổi nghề: `-nghe chon luyen_dan` (2,000 💠)");

  if (sub==="xem"||sub==="cong_thuc") {
    const lt = p.linh_thao||{};
    const kho = LINH_THAO.map(t=>`${t.emoji} ${t.ten}: **${lt[t.id]||0}**`).join("\n");
    const e = new EmbedBuilder().setTitle("⚗️ Luyện Đan — Công Thức & Kho").setColor(0x1ABC9C)
      .setDescription(`**Kho Dược Liệu:**\n${kho}\n\nHái thảo: \`-kiem_linh_thao\` (CD 20ph)\n━━━━━━━━━━━━━━━━━━━━`);
    for (const d of DAN_DUOC) {
      const ct = Object.entries(d.cong_thuc).map(([k,v])=>{const t=LINH_THAO.find(x=>x.id===k);return `${t?.emoji||""}${t?.ten||k} x${v}`;}).join(", ");
      e.addFields({name:`${d.emoji} ${d.ten} | \`${d.id}\``,value:`📋 ${ct} + 💠${fmt(d.phi)}\n${d.mo_ta}`,inline:false});
    }
    return msg.reply({embeds:[e]});
  }

  if (sub==="lam") {
    const did = (args[1]||"").toLowerCase();
    const dan = DAN_DUOC.find(d=>d.id===did);
    if (!dan) return msg.reply(`❌ Không tìm thấy \`${did}\`. Dùng \`-luyen_dan xem\`.`);
    if (p.canh_gioi<dan.yeu_cau_cap) return msg.reply(`❌ Cần tầng **${dan.yeu_cau_cap}**!`);
    if (Number(p.linh_thach)<dan.phi) return msg.reply(`❌ Cần **${fmt(dan.phi)} 💠**!`);
    const lt = p.linh_thao||{};
    for (const [k,v] of Object.entries(dan.cong_thuc)) {
      if ((lt[k]||0)<v) { const t=LINH_THAO.find(x=>x.id===k); return msg.reply(`❌ Thiếu **${t?.ten||k}**! Cần ${v}, có ${lt[k]||0}.\nDùng \`-kiem_linh_thao\` để hái.`); }
    }
    for (const [k,v] of Object.entries(dan.cong_thuc)) lt[k]=(lt[k]||0)-v;
    const dd = p.dan_duoc||{}; dd[dan.id]=(dd[dan.id]||0)+1;
    await db("UPDATE players SET linh_thach=linh_thach-$1,linh_thao=$2,dan_duoc=$3 WHERE user_id=$4",[dan.phi,JSON.stringify(lt),JSON.stringify(dd),uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`⚗️ Luyện Thành Công! ${dan.emoji} ${dan.ten}`).setColor(0x1ABC9C)
      .setDescription(`**${msg.author.username}** luyện được **${dan.ten}**!\n\n${dan.mo_ta}\nDùng: \`-dung_dan ${dan.id}\``)
      .setFooter({text:`-${fmt(dan.phi)} 💠 | Kho: ${dd[dan.id]}x ${dan.ten}`})]});
  }
  return msg.reply("⚗️ `-luyen_dan xem` — Công thức & kho\n⚗️ `-luyen_dan lam <id>` — Luyện đan");
});

reg("kiem_linh_thao", ["klt","hai_thao"], async (msg) => {
  const uid = msg.author.id;
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau` trước!");
  const p = r.rows[0];
  const CD = p.nghe==="luyen_dan" ? 20 : 40;
  const elapsed = (Date.now()-Number(p.kiem_thao_cd||0))/60000;
  if (elapsed<CD) return msg.reply(`⏳ Vừa hái xong! Còn **${Math.ceil(CD-elapsed)} phút**.`);
  const avail = LINH_THAO.filter(t=>p.canh_gioi>=t.yeu_cau_cap);
  if (!avail.length) return msg.reply("❌ Chưa đủ cảnh giới!");
  const thu = avail[Math.floor(Math.random()*avail.length)];
  const sl = p.nghe==="luyen_dan" ? Math.floor(Math.random()*3)+2 : Math.floor(Math.random()*2)+1;
  const lt = p.linh_thao||{}; lt[thu.id]=(lt[thu.id]||0)+sl;
  await db("UPDATE players SET linh_thao=$1,kiem_thao_cd=$2 WHERE user_id=$3",[JSON.stringify(lt),Date.now(),uid]);
  return msg.reply({embeds:[new EmbedBuilder().setTitle("🌿 Hái Dược Liệu!").setColor(0x2ECC71)
    .setDescription(`**${msg.author.username}** hái **${thu.emoji} ${thu.ten} x${sl}**!\n${thu.mo_ta}${p.nghe==="luyen_dan"?"\n✨ *Luyện Đan Sư: CD ngắn & số lượng nhiều hơn!*":""}`)
    .setFooter({text:`CD: ${CD} phút | Tổng: ${lt[thu.id]}x`})]});
});

reg("dung_dan", ["use_dan"], async (msg, args) => {
  const uid = msg.author.id, did=(args[0]||"").toLowerCase();
  if (!did) return msg.reply("❌ `-dung_dan <id>` | Xem kho: `-luyen_dan xem`");
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0];
  const dan = DAN_DUOC.find(d=>d.id===did);
  if (!dan) return msg.reply(`❌ Không tìm thấy đan \`${did}\`.`);
  const dd = p.dan_duoc||{};
  if (!dd[dan.id]||dd[dan.id]<1) return msg.reply(`❌ Không có **${dan.ten}**! Luyện hoặc mua từ Luyện Đan Sư.`);
  dd[dan.id]-=1;
  await db("UPDATE players SET dan_duoc=$1 WHERE user_id=$2",[JSON.stringify(dd),uid]);
  const {loai,gia_tri,thoi_gian} = dan.hieu_ung;
  let kqStr;
  if (loai==="heal") { const h=Math.floor(tinhCS(p).hp_max*gia_tri); await db("UPDATE players SET hp=LEAST(hp_max,hp+$1) WHERE user_id=$2",[h,uid]); kqStr=`❤️ Hồi **+${fmt(h)} HP**!`; }
  else { await apBuff(uid,loai,gia_tri,thoi_gian); kqStr=`✨ **+${Math.round(gia_tri*100)}%** ${loai==="exp_bonus"?"📈 EXP":"⚔️ ATK/🛡️ DEF"} trong **${fTime(thoi_gian)}**!`; }
  return msg.reply({embeds:[new EmbedBuilder().setTitle(`${dan.emoji} Dùng ${dan.ten}`).setColor(0x1ABC9C).setDescription(`**${msg.author.username}** uống **${dan.ten}**!\n\n${kqStr}`).setFooter({text:`Còn lại: ${dd[dan.id]||0}x`})]});
});

// ══════════════════════════════════════════════════
//  NGHỀ: LUYỆN KHÍ SƯ
// ══════════════════════════════════════════════════

reg("ren_luyen", ["rl","forge"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0];
  if (p.nghe!=="luyen_khi") return msg.reply("❌ Lệnh này chỉ dành cho **🔧 Luyện Khí Sư**!\nĐổi nghề: `-nghe chon luyen_khi`");
  const vk = VU_KHI.find(v=>v.id===p.vu_khi), cap = p.vu_khi_cap||0, next = REN_LUYEN_CAP.find(rc=>rc.cap===cap+1);

  if (sub==="xem") {
    const e = new EmbedBuilder().setTitle("🔧 Luyện Khí Sư — Rèn Vũ Khí").setColor(0xE67E22)
      .setDescription(`🗡️ **${vk?.ten||"?"}** — Cấp nâng: ⬆️ +${cap}\n\n━━━━━━━━━━━━━━━━━━━━\nDùng \`-ren_luyen nang_cap\` để nâng`);
    for (const rc of REN_LUYEN_CAP) {
      const mk = rc.cap<=cap?"✅":rc.cap===cap+1?"➡️":"🔒";
      const ct = Object.entries(rc.vat_lieu).map(([k,v])=>{const t=LINH_THAO.find(x=>x.id===k);return `${t?.ten||k} x${v}`;}).join(", ");
      e.addFields({name:`${mk} +${rc.cap}: ${rc.mo_ta}`,value:`💠 ${fmt(rc.phi)} | 🌿 ${ct}`,inline:false});
    }
    return msg.reply({embeds:[e]});
  }

  if (sub==="nang_cap"||sub==="up") {
    if (!next) return msg.reply("✨ Vũ khí đã đạt cấp tối đa (+8)!");
    if (Number(p.linh_thach)<next.phi) return msg.reply(`❌ Cần **${fmt(next.phi)} 💠**!`);
    const lt = p.linh_thao||{};
    for (const [k,v] of Object.entries(next.vat_lieu)) {
      if ((lt[k]||0)<v) { const t=LINH_THAO.find(x=>x.id===k); return msg.reply(`❌ Thiếu **${t?.ten||k}**! Cần ${v}, có ${lt[k]||0}.\nDùng \`-kiem_linh_thao\`.`); }
    }
    for (const [k,v] of Object.entries(next.vat_lieu)) lt[k]=(lt[k]||0)-v;
    await db("UPDATE players SET linh_thach=linh_thach-$1,linh_thao=$2,vu_khi_cap=$3 WHERE user_id=$4",[next.phi,JSON.stringify(lt),next.cap,uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`🔧 Rèn Thành Công! ⬆️ +${next.cap}`).setColor(0xE67E22)
      .setDescription(`**${vk?.ten||"Vũ khí"}** nâng lên **+${next.cap}**!\n\n✨ ${next.mo_ta}\n💠 Tốn ${fmt(next.phi)}`)
      .setFooter({text:"Chiến lực tăng vọt!"})]});
  }
  return msg.reply("🔧 `-ren_luyen xem` — Xem cấp vũ khí\n🔧 `-ren_luyen nang_cap` — Nâng cấp");
});

// ══════════════════════════════════════════════════
//  NGHỀ: PHÙ LỤC SƯ
// ══════════════════════════════════════════════════

reg("ve_phu", ["vp","talisman"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0];
  if (p.nghe!=="phu_luc") return msg.reply("❌ Lệnh này chỉ dành cho **📜 Phù Lục Sư**!\nĐổi nghề: `-nghe chon phu_luc`");

  if (sub==="xem") {
    const kho = p.phu_luc||{};
    const e = new EmbedBuilder().setTitle("📜 Phù Lục Sư — Kho Phù").setColor(0x9B59B6)
      .setDescription("`-ve_phu tao <id>` — Vẽ phù | `-dung_phu <id>` — Dùng\n━━━━━━━━━━━━━━━━━━━━");
    for (const ph of PHU_LUC_DATA) {
      const {loai,gia_tri,thoi_gian} = ph.hieu_ung;
      e.addFields({name:`${ph.emoji} ${ph.ten} | \`${ph.id}\``,value:`💠 ${fmt(ph.phi)} | Tầng ${ph.yeu_cau_cap} | Kho: **${kho[ph.id]||0}**\n✨ +${Math.round(gia_tri*100)}% ${loai.replace("_bonus","")} — ${fTime(thoi_gian)}\n${ph.mo_ta}`,inline:false});
    }
    return msg.reply({embeds:[e]});
  }

  if (sub==="tao") {
    const pid=(args[1]||"").toLowerCase(), ph=PHU_LUC_DATA.find(x=>x.id===pid);
    if (!ph) return msg.reply(`❌ Không tìm thấy \`${pid}\`. Dùng \`-ve_phu xem\`.`);
    if (p.canh_gioi<ph.yeu_cau_cap) return msg.reply(`❌ Cần tầng **${ph.yeu_cau_cap}**!`);
    if (Number(p.linh_thach)<ph.phi) return msg.reply(`❌ Cần **${fmt(ph.phi)} 💠**!`);
    const kho = p.phu_luc||{}; kho[ph.id]=(kho[ph.id]||0)+1;
    await db("UPDATE players SET linh_thach=linh_thach-$1,phu_luc=$2 WHERE user_id=$3",[ph.phi,JSON.stringify(kho),uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`📜 Vẽ Thành Công! ${ph.emoji} ${ph.ten}`).setColor(0x9B59B6)
      .setDescription(`**${ph.ten}** đã được vẽ!\n✨ ${ph.mo_ta}\nDùng: \`-dung_phu ${ph.id}\``)
      .setFooter({text:`-${fmt(ph.phi)} 💠 | Kho: ${kho[ph.id]}x`})]});
  }
  return msg.reply("📜 `-ve_phu xem` — Xem kho\n📜 `-ve_phu tao <id>` — Vẽ phù mới");
});

reg("dung_phu", ["use_phu"], async (msg, args) => {
  const uid = msg.author.id, pid=(args[0]||"").toLowerCase();
  if (!pid) return msg.reply("❌ `-dung_phu <id>` | Xem kho: `-ve_phu xem`");
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0];
  const ph = PHU_LUC_DATA.find(x=>x.id===pid);
  if (!ph) return msg.reply(`❌ Không tìm thấy phù \`${pid}\`.`);
  const kho = p.phu_luc||{};
  if (!kho[ph.id]||kho[ph.id]<1) return msg.reply(`❌ Không có **${ph.ten}**! Dùng \`-ve_phu tao ${ph.id}\`.`);
  kho[ph.id]-=1;
  await db("UPDATE players SET phu_luc=$1 WHERE user_id=$2",[JSON.stringify(kho),uid]);
  const {loai,gia_tri,thoi_gian} = ph.hieu_ung;
  if (loai==="all_bonus") { await apBuff(uid,"atk_bonus",gia_tri,thoi_gian); await apBuff(uid,"def_bonus",gia_tri,thoi_gian); await apBuff(uid,"exp_bonus",gia_tri,thoi_gian); }
  else await apBuff(uid,loai,gia_tri,thoi_gian);
  return msg.reply({embeds:[new EmbedBuilder().setTitle(`📜 Kích Hoạt ${ph.emoji} ${ph.ten}`).setColor(0x9B59B6)
    .setDescription(`✨ **+${Math.round(gia_tri*100)}%** ${loai==="all_bonus"?"ATK/DEF/EXP":loai.replace("_bonus","")} trong **${fTime(thoi_gian)}**!`)
    .setFooter({text:`Còn lại: ${kho[ph.id]||0}x`})]});
});

// ══════════════════════════════════════════════════
//  NGHỀ: ÁM SÁT GIẢ
// ══════════════════════════════════════════════════

reg("am_sat", ["as_attack","assassinate"], async (msg, args) => {
  const uid = msg.author.id, target = msg.mentions.users.first();
  if (!target||target.id===uid||target.bot) return msg.reply("❌ Dùng: `-am_sat @người_chơi` (không phải bot/chính mình)");
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0];
  if (p.nghe!=="an_sat") return msg.reply("❌ Lệnh này chỉ dành cho **🗡️ Ám Sát Giả**!\nĐổi nghề: `-nghe chon an_sat`");
  const elapsed = (Date.now()-Number(p.am_sat_cd||0))/60000;
  if (elapsed<60) return msg.reply(`⏳ Cần ẩn náu thêm **${Math.ceil(60-elapsed)} phút**!`);
  const r2 = await db("SELECT * FROM players WHERE user_id=$1",[target.id]);
  if (!r2.rows.length) return msg.reply(`❌ **${target.username}** chưa bắt đầu!`);
  const p2 = r2.rows[0];
  const ty_le = Math.min(0.80, Math.max(0.10, 0.40 + (p.canh_gioi-p2.canh_gioi)*0.03));
  await db("UPDATE players SET am_sat_cd=$1 WHERE user_id=$2",[Date.now(),uid]);
  if (Math.random()<ty_le) {
    const cuop = Math.floor(Number(p2.linh_thach)*0.08);
    if (cuop<10) return msg.reply(`✅ Ám sát thành công nhưng **${target.username}** không có linh thạch đáng cướp!`);
    await db("UPDATE players SET linh_thach=linh_thach+$1 WHERE user_id=$2",[cuop,uid]);
    await db("UPDATE players SET linh_thach=GREATEST(0,linh_thach-$1) WHERE user_id=$2",[cuop,target.id]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle("🗡️ Ám Sát Thành Công!").setColor(0x2C3E50)
      .setDescription(`**${msg.author.username}** ẩn mình trong bóng tối...\n\nMột nhát kiếm chớp lóe — **${target.username}** không kịp phản ứng!\n💠 Đoạt được **${fmt(cuop)} Linh Thạch**!`)
      .setFooter({text:`Tỉ lệ ${Math.round(ty_le*100)}% | CD: 60 phút`})]});
  }
  return msg.reply({embeds:[new EmbedBuilder().setTitle("🗡️ Ám Sát Thất Bại!").setColor(0xE74C3C)
    .setDescription(`**${msg.author.username}** tiến hành ám sát nhưng bị **${target.username}** phát hiện!\n\n*Thoát thân trước đã...*`)
    .setFooter({text:`Tỉ lệ ${Math.round(ty_le*100)}% | CD: 60 phút`})]});
});

// ══════════════════════════════════════════════════
//  NGHỀ: PHONG THỦY SƯ
// ══════════════════════════════════════════════════

reg("phong_thuy", ["pt","fengshui"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"boi").toLowerCase();
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0];
  if (p.nghe!=="phong_thuy") return msg.reply("❌ Lệnh này chỉ dành cho **🧭 Phong Thủy Sư**!\nĐổi nghề: `-nghe chon phong_thuy`");
  const CD = 6*3600, elapsed = (Date.now()-Number(p.phong_thuy_cd||0))/1000;

  if (sub==="xem") return msg.reply({embeds:[new EmbedBuilder().setTitle("🧭 Phong Thủy Sư").setColor(0xF39C12)
    .setDescription(`**Buff đang hoạt động:**\n${buffStatus(p)}${elapsed<CD?`\n\n⏳ Bói lại sau: **${fTime(Math.ceil(CD-elapsed))}**`:"\n\n✅ Sẵn sàng bói vận! `-phong_thuy boi`"}`)]});

  if (sub==="boi") {
    if (elapsed<CD) return msg.reply(`⏳ Vừa xem vận rồi! Bói lại sau **${fTime(Math.ceil(CD-elapsed))}**.`);
    let acc=0, van=PHONG_THUY_VAN[2]; const rand=Math.random()*100;
    for (const v of PHONG_THUY_VAN) { acc+=v.rate; if(rand<acc){van=v;break;} }
    await db("UPDATE players SET phong_thuy_cd=$1 WHERE user_id=$2",[Date.now(),uid]);
    if (van.hieu_ung) await apBuff(uid,van.hieu_ung.loai,van.hieu_ung.gia_tri,van.hieu_ung.thoi_gian);
    const clr = van.ten.includes("Cát")?0xFFD700:van.ten.includes("Hung")?0xE74C3C:0x95A5A6;
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`🧭 Bói Vận — ${van.emoji} ${van.ten}`).setColor(clr)
      .setDescription(`**${msg.author.username}** lắng nghe đất trời...\n\n**${van.emoji} ${van.ten}**\n${van.mo_ta}${van.hieu_ung?"\n\n✨ Buff đã kích hoạt!":""}`)
      .setFooter({text:"Bói lại sau 6 giờ"})]});
  }
  return msg.reply("🧭 `-phong_thuy boi` — Bói vận (6h/lần)\n🧭 `-phong_thuy xem` — Xem buff hiện tại");
});

// ── nghe ──────────────────────────────────────────
reg("nghe", ["job","profession"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  if (sub==="xem"||sub==="list") {
    const e = new EmbedBuilder().setTitle("⚗️ Nghề Nghiệp Tu Tiên").setColor(0x1ABC9C)
      .setDescription("Mỗi nghề có lệnh riêng và lợi ích độc đáo!\n`-nghe chon <id>` để chọn (đổi tốn 2,000 💠)\n━━━━━━━━━━━━━━━━━━━━");
    for (const [k,v] of Object.entries(NGHE)) {
      const bs = Object.entries(v.bonus).map(([bk,bv])=>`+${Math.round(bv*100)}% ${bk.replace("_bonus","").replace("_"," ")}`).join(", ");
      e.addFields({name:`${v.emoji} ${v.ten} | \`${k}\``,value:`${v.mo_ta}\n✨ Passive: ${bs}\n🔧 Lệnh: ${v.lenh}`,inline:false});
    }
    return msg.reply({embeds:[e]});
  }
  if (sub==="chon"||sub==="chọn") {
    const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
    if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
    const p = r.rows[0]; const nk=(args[1]||"").toLowerCase();
    if (!NGHE[nk]) return msg.reply("❌ Nghề không hợp lệ! Dùng `-nghe xem`.");
    if (p.nghe===nk) return msg.reply("⚠️ Đang theo nghề này rồi!");
    const phi = p.nghe ? 2000 : 0;
    if (phi>0&&Number(p.linh_thach)<phi) return msg.reply(`❌ Cần **${fmt(phi)} 💠** để đổi nghề!`);
    await db("UPDATE players SET nghe=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[nk,phi,uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`${NGHE[nk].emoji} Chọn Nghề: ${NGHE[nk].ten}`).setColor(0x1ABC9C)
      .setDescription(`**${msg.author.username}** trở thành **${NGHE[nk].ten}**!\n\n${NGHE[nk].mo_ta}\n🔧 **Lệnh nghề:** ${NGHE[nk].lenh}${phi?`\n💠 Tốn ${fmt(phi)}`:""}`)
    ]});
  }
  return msg.reply("❌ `-nghe [xem|chon <id>]`");
});

// ── tam_ma ────────────────────────────────────────
reg("tam_ma", ["tamma","heart"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0], tm = getTamMa(p.tam_ma);
  if (sub==="xem") return msg.reply({embeds:[new EmbedBuilder().setTitle("🧿 Tâm Ma").setColor(p.tam_ma>=40?0x3498DB:0x8B0000)
    .setDescription(`**${tm.emoji} ${tm.ten}** (${p.tam_ma}/100)\n\n${tm.mo_ta}\n\n━━━━━━━━━━━━━━━━━━━━\n😇 **Nhân Đạo** (≥80): +15% EXP, +10% DEF\n😐 **Trung Dung** (40-79): Bình thường\n😈 **Ma Đạo** (0-39): +20% ATK, -10% DEF\n👿 **Ác Ma** (<0): +35% ATK, -20% DEF`)
    .addFields({name:"Tịnh Hóa",value:"`-tam_ma tu_tam <số>` — 1,000💠/lần, +10",inline:true},{name:"Sa Ma",value:"`-tam_ma nhap_ma <số>` — Miễn phí, -15",inline:true})]});
  if (sub==="tu_tam") {
    const sl=parseInt(args[1])||1; if(sl<1||sl>10)return msg.reply("❌ 1-10 lần!");
    const phi=1000*sl; if(Number(p.linh_thach)<phi)return msg.reply(`❌ Cần **${fmt(phi)} 💠**!`);
    if(p.tam_ma>=100)return msg.reply("✅ Tâm ma tối cao rồi!");
    const tang=Math.min(100-p.tam_ma,sl*10),ntm=p.tam_ma+tang;
    await db("UPDATE players SET tam_ma=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[ntm,phi,uid]);
    const tm2=getTamMa(ntm); return msg.reply(`✨ Tâm ma: **${p.tam_ma}** → **${ntm}** (${tm2.emoji} ${tm2.ten}). -**${fmt(phi)} 💠**.`);
  }
  if (sub==="nhap_ma") {
    const sl=parseInt(args[1])||1; if(sl<1||sl>10)return msg.reply("❌ 1-10 lần!");
    if(p.tam_ma<=-100)return msg.reply("☠️ Đã hoàn toàn sa vào ác ma!");
    const giam=Math.min(p.tam_ma+100,sl*15),ntm=p.tam_ma-giam;
    await db("UPDATE players SET tam_ma=$1 WHERE user_id=$2",[ntm,uid]);
    const tm2=getTamMa(ntm); return msg.reply(`😈 Tâm ma: **${p.tam_ma}** → **${ntm}** (${tm2.emoji} ${tm2.ten})`);
  }
  return msg.reply("❌ `-tam_ma [xem|tu_tam <số>|nhap_ma <số>]`");
});

// ── huyet_mach ────────────────────────────────────
reg("huyet_mach", ["huyet","bloodline"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r = await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if (!r.rows.length) return msg.reply("❌ Dùng `-bat_dau`!");
  const p = r.rows[0];
  if (sub==="xem") {
    const lc=LINH_CAN[p.linh_can],hm=HUYET_MACH[p.huyet_mach];
    return msg.reply({embeds:[new EmbedBuilder().setTitle("🧬 Huyết Mạch & Linh Căn").setColor(0xE74C3C)
      .addFields(
        {name:`${lc.emoji} Linh Căn: ${lc.ten}`,value:`⚔️+${Math.round(lc.bonus_atk*100)}% 🛡️+${Math.round(lc.bonus_def*100)}% 📈+${Math.round(lc.bonus_exp*100)}%\n*⚠️ Thiên mệnh — không thể thay đổi!*`,inline:false},
        {name:`${hm.emoji} Huyết Mạch: ${hm.ten}`,value:`✨ Nhân chỉ số: x${hm.multiplier}`,inline:false},
        {name:"📊 Tất Cả Huyết Mạch",value:Object.entries(HUYET_MACH).map(([,v])=>`${v.emoji} **${v.ten}**: x${v.multiplier} (${v.rate}%)`).join("\n"),inline:false},
        {name:"🌀 Chuyển Hóa",value:"`-huyet_mach chuyen_hoa` — 30% thành công | 💠 50,000",inline:false}
      )]});
  }
  if (sub==="chuyen_hoa"||sub==="ch") {
    if(p.huyet_mach==="tien")return msg.reply("✨ Đã **Tiên Huyết** — tối cao!");
    if(Number(p.linh_thach)<50000)return msg.reply("❌ Cần **50,000 💠**!");
    await db("UPDATE players SET linh_thach=linh_thach-50000 WHERE user_id=$1",[uid]);
    const ord=["pham","linh","than","thanh","tien"],idx=ord.indexOf(p.huyet_mach);
    if(Math.random()<0.30){const nk=ord[idx+1],nh=HUYET_MACH[nk];await db("UPDATE players SET huyet_mach=$1 WHERE user_id=$2",[nk,uid]);return msg.reply({embeds:[new EmbedBuilder().setTitle("🌟 Chuyển Hóa Thành Công!").setColor(0xFFD700).setDescription(`${HUYET_MACH[p.huyet_mach].emoji} **${HUYET_MACH[p.huyet_mach].ten}** → ${nh.emoji} **${nh.ten}**\nx${nh.multiplier} | -50,000 💠`)]});}
    return msg.reply(`💔 Thất bại! Mất **50,000 💠**.\n*Vận mệnh không theo ý muốn...*`);
  }
  return msg.reply("❌ `-huyet_mach [xem|chuyen_hoa]`");
});

// ── truyen_thua ───────────────────────────────────
reg("truyen_thua", ["inherit"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  if (sub==="xem"||sub==="list") {
    const e=new EmbedBuilder().setTitle("📜 Truyền Thừa Cổ Đại").setColor(0xE67E22).setDescription("`-truyen_thua chon <id>` để tiếp nhận");
    for(const t of TRUYEN_THUA_LIST){const cp=CONG_PHAP.find(c=>c.id===t.cong_phap),bp=BI_PHAP.find(b=>b.id===t.bi_phap);e.addFields({name:`${t.emoji} ${t.ten} | \`${t.id}\``,value:`Tầng **${t.yeu_cau_cap}** | 💠 ${fmt(t.linh_thach)}\n${t.mo_ta}\n📖 ${cp?.ten} + ✨ ${bp?.ten}`,inline:false});}
    return msg.reply({embeds:[e]});
  }
  if (sub==="chon"||sub==="chọn") {
    const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);
    if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");
    const p=r.rows[0],id=(args[1]||"").toLowerCase(),tt=TRUYEN_THUA_LIST.find(t=>t.id===id);
    if(!tt)return msg.reply(`❌ Không tìm thấy \`${id}\`.`);
    if(p.canh_gioi<tt.yeu_cau_cap)return msg.reply(`❌ Cần tầng **${tt.yeu_cau_cap}**!`);
    if(Number(p.linh_thach)<tt.linh_thach)return msg.reply(`❌ Cần **${fmt(tt.linh_thach)} 💠**!`);
    const bp=[...(p.bi_phap||[])];if(!bp.includes(tt.bi_phap))bp.push(tt.bi_phap);
    const ntm=tt.tam_ma_penalty?Math.max(-100,p.tam_ma-tt.tam_ma_penalty):p.tam_ma;
    await db("UPDATE players SET cong_phap=$1,bi_phap=$2,linh_thach=linh_thach-$3,tam_ma=$4 WHERE user_id=$5",[tt.cong_phap,bp,tt.linh_thach,ntm,uid]);
    const cp=CONG_PHAP.find(c=>c.id===tt.cong_phap),bpp=BI_PHAP.find(b=>b.id===tt.bi_phap);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`${tt.emoji} Tiếp Nhận Truyền Thừa!`).setColor(0xE67E22).setDescription(`**${tt.ten}**\n📖 **${cp?.ten}**\n✨ **${bpp?.ten}**\n${tt.tam_ma_penalty?`⚠️ Tâm ma -${tt.tam_ma_penalty}\n`:""}-💠 **${fmt(tt.linh_thach)}**`)]});
  }
  return msg.reply("❌ `-truyen_thua [xem|chon <id>]`");
});

// ── bi_phap ───────────────────────────────────────
reg("bi_phap", ["biphap"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);
  if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");
  const p=r.rows[0];
  if (sub==="xem"||sub==="list") {
    const bp=p.bi_phap||[]; if(!bp.length)return msg.reply("📭 Chưa có bí pháp! `-shop bi_phap`.");
    const e=new EmbedBuilder().setTitle("✨ Bí Pháp").setColor(0x9B59B6);
    for(const id of bp){const b=BI_PHAP.find(x=>x.id===id);if(!b)continue;const st=b.loai==="phong_thu"?`🛡️ Giảm ${b.giam_dame_pct*100}%`:b.loai==="hoi_phuc"?`❤️ Hồi ${b.heal_pct*100}% HP`:`⚔️ ${b.sat_thuong_pct*100}% ATK${b.tieu_hao_hp_pct?` ⚠️-${b.tieu_hao_hp_pct*100}% HP`:""}`;e.addFields({name:`✨ ${b.ten} | \`${b.id}\``,value:`${b.mo_ta}\n${st} | CD: ${b.hoi_chieu} lượt`,inline:false});}
    return msg.reply({embeds:[e]});
  }
  if (sub==="kich_hoat"||sub==="kh"||sub==="use") {
    const bpId=(args[1]||"").toLowerCase(),mt=args.slice(2).join(" ")||"kẻ địch";
    const bp=p.bi_phap||[]; if(!bpId)return msg.reply("❌ `-bi_phap kich_hoat <id>`");
    if(!bp.includes(bpId))return msg.reply(`❌ Không có \`${bpId}\`!`);
    const b=BI_PHAP.find(x=>x.id===bpId); if(!b)return msg.reply("❌ Không tồn tại!");
    const {atk,hp_max}=tinhCS(p); let kqStr="";
    if(b.loai==="tan_cong"||b.loai==="ma_dao"){const d=Math.floor(atk*b.sat_thuong_pct);let ex="";if(b.tieu_hao_hp_pct){const th=Math.floor(hp_max*b.tieu_hao_hp_pct);await db("UPDATE players SET hp=GREATEST(1,hp-$1),tam_ma=GREATEST(-100,tam_ma-10) WHERE user_id=$2",[th,uid]);ex=`\n⚠️ Mất ${fmt(th)} HP.`;}kqStr=`💥 Gây **${fmt(d)}** sát thương lên **${mt}**!${ex}`;}
    else if(b.loai==="phong_thu"){kqStr=`🛡️ Giảm **${b.giam_dame_pct*100}%** sát thương!`;}
    else{const h=Math.floor(hp_max*b.heal_pct);await db("UPDATE players SET hp=LEAST(hp_max,hp+$1) WHERE user_id=$2",[h,uid]);kqStr=`❤️ Hồi **${fmt(h)} HP**!`;}
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`✨ ${b.ten}`).setColor(0x9B59B6).setDescription(`**${msg.author.username}** tung **${b.ten}**!\n\n${kqStr}`).setFooter({text:b.mo_ta})]});
  }
  return msg.reply("❌ `-bi_phap [xem|kich_hoat <id>]`");
});

// ── dong_phu ──────────────────────────────────────
reg("dong_phu", ["donphu","cave"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  if (sub==="xem"||sub==="list") {
    const e=new EmbedBuilder().setTitle("🏔️ Động Phủ").setColor(0x8E44AD).setDescription("`-dong_phu thue <id>` để thuê");
    DONG_PHU.forEach(d=>e.addFields({name:`${d.emoji} ${d.ten} | \`${d.id}\``,value:`Tầng **${d.yeu_cau_cap}** | 📈+${Math.round(d.exp_bonus*100)}% ⚔️+${Math.round(d.atk_bonus*100)}% 🛡️+${Math.round(d.def_bonus*100)}%\n💠 ${fmt(d.gia_thue)} | ${d.mo_ta}`,inline:false}));
    return msg.reply({embeds:[e]});
  }
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];
  if (sub==="thue"||sub==="rent") {
    const d=DONG_PHU.find(x=>x.id===(args[1]||"").toLowerCase());
    if(!d)return msg.reply("❌ `-dong_phu xem`.");
    if(p.canh_gioi<d.yeu_cau_cap)return msg.reply(`❌ Cần tầng **${d.yeu_cau_cap}**!`);
    if(Number(p.linh_thach)<d.gia_thue)return msg.reply(`❌ Cần **${fmt(d.gia_thue)} 💠**!`);
    await db("UPDATE players SET dong_phu=$1,linh_thach=linh_thach-$2 WHERE user_id=$3",[d.id,d.gia_thue,uid]);
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`${d.emoji} Thuê ${d.ten}!`).setColor(0x8E44AD).setDescription(`📈+${Math.round(d.exp_bonus*100)}% ⚔️+${Math.round(d.atk_bonus*100)}% 🛡️+${Math.round(d.def_bonus*100)}%\n-**${fmt(d.gia_thue)} 💠**`)]});
  }
  if (sub==="roi"||sub==="leave") { if(!p.dong_phu)return msg.reply("❌ Chưa thuê!"); const d=DONG_PHU.find(x=>x.id===p.dong_phu); await db("UPDATE players SET dong_phu=NULL WHERE user_id=$1",[uid]); return msg.reply(`✅ Rời **${d?.ten||p.dong_phu}**.`); }
  return msg.reply("❌ `-dong_phu [xem|thue <id>|roi]`");
});

// ── bang_hoi ──────────────────────────────────────
reg("bang_hoi", ["bh","guild"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const r=await db("SELECT * FROM players WHERE user_id=$1",[uid]);if(!r.rows.length)return msg.reply("❌ Dùng `-bat_dau`!");const p=r.rows[0];
  if(sub==="tao"){const ten=args.slice(1).join(" ").trim();if(!ten)return msg.reply("❌ `-bang_hoi tao <tên>`");if(p.bang_hoi)return msg.reply("❌ Đã có bang rồi!");if(ten.length<2||ten.length>30)return msg.reply("❌ Tên 2-30 ký tự!");if(Number(p.linh_thach)<5000)return msg.reply("❌ Cần **5,000 💠**!");const ex=await db("SELECT id FROM bang_hoi WHERE ten=$1",[ten]);if(ex.rows.length)return msg.reply("❌ Tên đã tồn tại!");const bid=ten.toLowerCase().replace(/\s+/g,"_")+"_"+Date.now();await db("INSERT INTO bang_hoi(id,ten,chu_nhan,thanh_vien)VALUES($1,$2,$3,$4)",[bid,ten,uid,[uid]]);await db("UPDATE players SET bang_hoi=$1,linh_thach=linh_thach-5000 WHERE user_id=$2",[ten,uid]);return msg.reply({embeds:[new EmbedBuilder().setTitle("🏯 Bang Hội Thành Lập!").setColor(0xFFD700).setDescription(`**${msg.author.username}** lập bang **${ten}**!\n-**5,000 💠**`)]});}
  if(sub==="gia_nhap"||sub==="join"){const ten=args.slice(1).join(" ").trim();if(!ten)return msg.reply("❌ `-bang_hoi gia_nhap <tên>`");if(p.bang_hoi)return msg.reply("❌ Đã có bang!");const b=await db("SELECT * FROM bang_hoi WHERE ten=$1",[ten]);if(!b.rows.length)return msg.reply("❌ Không tìm thấy!");if(b.rows[0].thanh_vien.length>=50)return msg.reply("❌ Bang đủ 50 người!");await db("UPDATE bang_hoi SET thanh_vien=array_append(thanh_vien,$1) WHERE ten=$2",[uid,ten]);await db("UPDATE players SET bang_hoi=$1 WHERE user_id=$2",[ten,uid]);return msg.reply(`✅ Gia nhập **${ten}**!`);}
  if(sub==="roi"||sub==="leave"){if(!p.bang_hoi)return msg.reply("❌ Chưa gia nhập!");await db("UPDATE bang_hoi SET thanh_vien=array_remove(thanh_vien,$1) WHERE ten=$2",[uid,p.bang_hoi]);await db("UPDATE players SET bang_hoi=NULL WHERE user_id=$1",[uid]);return msg.reply(`✅ Rời **${p.bang_hoi}**.`);}
  if(sub==="donate"||sub==="gop"){if(!p.bang_hoi)return msg.reply("❌ Chưa gia nhập bang!");const sl=parseInt(args[1]);if(!sl||sl<1)return msg.reply("❌ `-bang_hoi donate <số>`");if(Number(p.linh_thach)<sl)return msg.reply("❌ Không đủ!");await db("UPDATE players SET linh_thach=linh_thach-$1 WHERE user_id=$2",[sl,uid]);await db("UPDATE bang_hoi SET linh_thach=linh_thach+$1 WHERE ten=$2",[sl,p.bang_hoi]);return msg.reply(`✅ Đóng góp **${fmt(sl)} 💠** cho **${p.bang_hoi}**!`);}
  const ten=args.slice(1).join(" ").trim()||p.bang_hoi;if(!ten)return msg.reply("❌ `-bang_hoi xem <tên>`");
  const b=await db("SELECT * FROM bang_hoi WHERE ten=$1",[ten]);if(!b.rows.length)return msg.reply("❌ Không tìm thấy!");const bh=b.rows[0];
  return msg.reply({embeds:[new EmbedBuilder().setTitle(`🏯 ${bh.ten}`).setColor(0x3498DB).addFields({name:"👑 Chủ Nhân",value:`<@${bh.chu_nhan}>`,inline:true},{name:"👥 Thành Viên",value:`${bh.thanh_vien.length}/50`,inline:true},{name:"💠 Quỹ",value:fmt(Number(bh.linh_thach)),inline:true})]});
});

// ── bang_xep_hang ─────────────────────────────────
reg("bang_xep_hang", ["bxh","top","rank"], async (msg, args) => {
  const loai=(args[0]||"canh_gioi").toLowerCase();
  let order,title;
  if(loai==="linh_thach"||loai==="lt"){order="linh_thach DESC";title="💠 Xếp Hạng Linh Thạch";}
  else if(loai==="pvp"){order="pvp_wins DESC";title="⚔️ Xếp Hạng PvP";}
  else{order="canh_gioi DESC, exp DESC";title="🏆 Xếp Hạng Cảnh Giới";}
  const r=await db(`SELECT username,canh_gioi,exp,linh_thach,pvp_wins,pvp_losses FROM players ORDER BY ${order} LIMIT 10`);
  if(!r.rows.length)return msg.reply("📭 Chưa có ai tu tiên!");
  const md=["🥇","🥈","🥉","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
  const rows=r.rows.map((p,i)=>{const cg=getCG(p.canh_gioi);const v=loai==="linh_thach"?`💠${fmt(Number(p.linh_thach))} | ${cg.ten}`:loai==="pvp"?`⚔️${p.pvp_wins}W/${p.pvp_losses}L | ${cg.ten}`:`${cg.ten} | ${fmt(Number(p.exp))} EXP`;return `${md[i]} **${p.username}** — ${v}`;});
  return msg.reply({embeds:[new EmbedBuilder().setTitle(title).setColor(0xFFD700).setDescription(rows.join("\n")).setFooter({text:"Top 10 tu tiên giả"})]});
});

// ── donate ────────────────────────────────────────
reg("donate", ["nap","muagoi"], async (msg, args) => {
  const uid = msg.author.id, sub=(args[0]||"xem").toLowerCase();
  const contact = process.env.DONATE_CONTACT || "Liên hệ Admin!";
  if (sub==="nap"&&uid===ADMIN_ID) {
    const tu=msg.mentions.users.first(),gid=args[2];
    if(!tu||!gid)return msg.reply("❌ Admin: `-donate nap @người <gói_id>`");
    const goi=GOI_DONATE.find(g=>g.id===gid);if(!goi)return msg.reply("❌ Gói không tồn tại.");
    const r=await db("SELECT user_id FROM players WHERE user_id=$1",[tu.id]);if(!r.rows.length)return msg.reply(`❌ **${tu.username}** chưa bắt đầu!`);
    await db("UPDATE players SET linh_thach=linh_thach+$1 WHERE user_id=$2",[goi.linh_thach,tu.id]);
    await msg.reply({embeds:[new EmbedBuilder().setTitle("✅ Nạp Thành Công!").setColor(0x00FF88).setDescription(`Nạp **${goi.ten}** cho **${tu.username}**!\n💠 +${fmt(goi.linh_thach)}${goi.bonus?`\n🎁 ${goi.bonus}`:""}`) ]});
    try{await tu.send({embeds:[new EmbedBuilder().setTitle("🎉 Donate!").setColor(0xFFD700).setDescription(`**${goi.ten}**: +${fmt(goi.linh_thach)} 💠`)]})}catch(e){}
    return;
  }
  if (sub==="mua") {
    const goi=GOI_DONATE.find(g=>g.id===args[1]);
    if(!goi)return msg.reply("❌ Dùng `-donate` để xem gói.");
    return msg.reply({embeds:[new EmbedBuilder().setTitle(`${goi.emoji} ${goi.ten}`).setColor(0xFFD700).setDescription(`**Nội dung:** ${goi.mo_ta}\n**Giá:** ${goi.gia_vnd}\n\n**Hướng dẫn:**\n1. Chuyển khoản\n2. Chụp ảnh giao dịch\n3. Liên hệ: **${contact}**\n4. Ghi Discord + ID gói \`${goi.id}\``)]});
  }
  const e=new EmbedBuilder().setTitle("💎 Donate Shop").setColor(0xFFD700).setDescription(`Linh Thạch & vật phẩm đặc biệt!\n📬 **${contact}**\n━━━━━━━━━━━━━━━━━━━━`);
  GOI_DONATE.forEach(g=>e.addFields({name:`${g.emoji} ${g.ten} | \`${g.id}\``,value:`${g.mo_ta} | **${g.gia_vnd}**`,inline:false}));
  return msg.reply({embeds:[e]});
});

// ── huong_dan ─────────────────────────────────────
reg("huong_dan", ["help","hd","lenh"], async (msg) => {
  const e1 = new EmbedBuilder().setTitle("🌌 Tu Tiên Bot — Hướng Dẫn").setColor(0x00BFFF).setDescription(
    "Tu luyện từ Phàm Nhân, vượt 39 cảnh giới, đạt cõi **Tiên Nhân**!\n\n━━━━━━━━━━━━━━━━━━━━\n**🔰 BẮT ĐẦU**\n1. `-bat_dau` — Khai mở linh căn & huyết mạch\n2. `-nghe chon <id>` — Chọn nghề nghiệp\n3. `-tu_luyen bat_dau` — Bắt đầu tu luyện AFK\n4. `-tu_luyen thu_thap` — Thu EXP + đột phá\n\n**🌟 39 CẢNH GIỚI**\nPhàm Nhân → Luyện Khí (1-9) → Trúc Cơ (10-13) → Kết Đan (14-17) → Nguyên Anh (18-21) → Hóa Thần (22-25) → Luyện Hư (26-29) → Hợp Thể (30-33) → Đại Thừa (34-37) → Độ Kiếp (38) → **✨ Tiên Nhân (39)**"
  );
  const e2 = new EmbedBuilder().setTitle("📜 Tất Cả Lệnh").setColor(0xFFD700).setDescription("Prefix: **`-`** | Alias trong `[]`").addFields(
    {name:"🧘 Tu Luyện",        value:"`-bat_dau` [`-bd`]\n`-thong_tin` [`-tt`] (có thể @tag)\n`-tu_luyen bat_dau|thu_thap|dung` [`-tl`]",inline:false},
    {name:"⚗️ Luyện Đan Sư",   value:"`-luyen_dan xem` — Công thức & kho\n`-luyen_dan lam <id>` — Luyện đan\n`-kiem_linh_thao` [`-klt`] — Hái thảo (CD 20ph)\n`-dung_dan <id>` — Uống đan dược",inline:true},
    {name:"🔧 Luyện Khí Sư",   value:"`-ren_luyen xem` — Xem cấp vũ khí\n`-ren_luyen nang_cap` — Nâng cấp\n*(Dùng thảo dược + 💠)*",inline:true},
    {name:"📜 Phù Lục Sư",     value:"`-ve_phu xem` — Xem kho\n`-ve_phu tao <id>` — Vẽ phù\n`-dung_phu <id>` — Kích hoạt buff",inline:true},
    {name:"🗡️ Ám Sát Giả",    value:"`-am_sat @người` — Cướp 8% LT\n*(CD 60ph, tỷ lệ theo cảnh giới)*",inline:true},
    {name:"🧭 Phong Thủy Sư",  value:"`-phong_thuy boi` — Bói vận (6h/lần)\n`-phong_thuy xem` — Xem buff",inline:true},
    {name:"⚔️ Chiến Đấu",      value:"`-danh_boss list` [`-boss`]\n`-danh_boss <id>` — Thách đấu boss\n`-pvp @người` — Tỷ thí (cướp 5% LT)\n`-bi_phap xem|kich_hoat <id>` [`-biphap`]",inline:false},
    {name:"📖 Nghề & Tu Luyện", value:"`-nghe xem|chon <id>` — Nghề nghiệp\n`-truyen_thua xem|chon <id>` — Truyền thừa\n`-dong_phu xem|thue|roi` [`-donphu`]\n`-tam_ma xem|tu_tam|nhap_ma` [`-tamma`]\n`-huyet_mach xem|chuyen_hoa` [`-huyet`]",inline:false},
    {name:"🏪 Shop",            value:"`-shop vu_khi|bao_boi|cong_phap|bi_phap`\n`-shop mua <loai> <id>`",inline:true},
    {name:"🏯 Bang Hội",        value:"`-bang_hoi tao|gia_nhap|roi|donate|xem` [`-bh`]",inline:true},
    {name:"🏆 Xếp Hạng",       value:"`-bxh` | `-bxh linh_thach` | `-bxh pvp` [`-top`]",inline:true},
  ).setFooter({text:"-help bất kỳ lúc nào!"});
  const e3 = new EmbedBuilder().setTitle("💡 Mẹo Tu Tiên").setColor(0x2ECC71).setDescription(
    "**⏱️ Tu AFK** — Tích EXP offline!\n`-tl bd` → Thoát → `-tl` thu EXP\n\n**🌿 Dược Liệu** — `-kiem_linh_thao` hái thảo\nLuyện Đan Sư: CD 20ph & số lượng nhiều hơn\n\n**⚗️ Luyện Đan** → `-luyen_dan lam <id>` → `-dung_dan <id>`\n\n**🔧 Luyện Khí** → `-ren_luyen nang_cap` tăng ATK vũ khí\n\n**📜 Phù Lục** → `-ve_phu tao <id>` → `-dung_phu <id>` kích hoạt buff\n\n**🗡️ Ám Sát** → `-am_sat @target` trộm 8% Linh Thạch\n\n**🧭 Phong Thủy** → `-phong_thuy boi` mỗi 6 giờ nhận buff ngẫu nhiên\n\n**💠 Kiếm LT nhanh:** Boss > PvP > Ám Sát"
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
  console.log(`\n🌌 Bot Tu Tiên sẵn sàng!`);
  console.log(`📡 Đăng nhập: ${client.user.tag}`);
  console.log(`🏯 ${client.guilds.cache.size} server(s)`);
  console.log(`🔑 Prefix: "${PREFIX}" | Lệnh: ${[...new Set(COMMANDS.values())].length}`);
  try { await initDB(); } catch (e) { console.error("❌ Lỗi DB:", e); }
  client.user.setActivity(`⚔️ Tu Tiên | ${PREFIX}help`, { type: 0 });
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.content.startsWith(PREFIX)) return;
  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const cmd = args.shift().toLowerCase();
  const handler = COMMANDS.get(cmd);
  if (!handler) return;
  try { await handler(message, args, client); }
  catch (err) { console.error(`❌ [${cmd}]:`, err); message.reply("❌ Có lỗi xảy ra!").catch(()=>{}); }
});

setInterval(() => console.log(`💓 ${new Date().toLocaleString("vi-VN")} | ${client.guilds.cache.size} guilds`), 10*60*1000);

if (!process.env.DISCORD_TOKEN) { console.error("❌ Thiếu DISCORD_TOKEN!"); process.exit(1); }
client.login(process.env.DISCORD_TOKEN).catch(e => { console.error("❌ Login thất bại:", e.message); process.exit(1); });
