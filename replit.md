# Tu Tiên Discord Bot

Bot Discord game nhập vai Tu Tiên bằng tiếng Việt, với 5 nghề nghiệp độc đáo và 39 cảnh giới tu luyện.

## Run & Operate

- `pnpm --filter @workspace/discord-bot run dev` — chạy Discord bot
- Bot cần được start thủ công qua workflow "Tu Tien Bot" trong Replit

## Required Environment Variables

- `DISCORD_TOKEN` — Token bot từ Discord Developer Portal (**bắt buộc**)
- `DATABASE_URL` — PostgreSQL connection string (**bắt buộc**)
- `ADMIN_ID` — Discord user ID của admin (để dùng `-donate nap`)
- `DONATE_CONTACT` — Thông tin liên hệ donate (hiện trong `-donate`)

## Stack

- Discord.js 14 + Node.js 24 (CommonJS)
- PostgreSQL (pg) — auto-migrate khi bot khởi động
- dotenv

## Where things live

- `artifacts/discord-bot/index.js` — Toàn bộ code bot (single file)
- `artifacts/discord-bot/.env.example` — Mẫu biến môi trường
- `artifacts/api-server/` — Express API server (không liên quan đến bot)

## Architecture decisions

- Bot dùng CommonJS (`require()`), không phải ESM — tránh xung đột với api-server TypeScript ESM
- Database tự-migrate bằng `ALTER TABLE IF NOT EXISTS` khi bot khởi động — không cần chạy migration thủ công
- Mỗi nghề có lệnh riêng, kiểm tra `p.nghe` và trả về lỗi rõ ràng nếu sai nghề
- Buff system dùng JSONB `buff_active` với timestamp hết hạn — không cần cron job
- EXP tu luyện tính theo giây thực (AFK-friendly): `calcEXP(p, giay)`

## Product

5 nghề với lệnh độc quyền:
- ⚗️ **Luyện Đan Sư** — Hái thảo (`-kiem_linh_thao`), luyện đan (`-luyen_dan`), uống đan (`-dung_dan`)
- 🔧 **Luyện Khí Sư** — Nâng cấp vũ khí +1~+8 (`-ren_luyen`)
- 📜 **Phù Lục Sư** — Vẽ phù buff (`-ve_phu`), kích hoạt (`-dung_phu`)
- 🗡️ **Ám Sát Giả** — Trộm 8% LT của người khác (`-am_sat @người`, CD 60ph)
- 🧭 **Phong Thủy Sư** — Bói vận nhận buff ngẫu nhiên (`-phong_thuy boi`, CD 6h)

## User preferences

- Bot là Tu Tiên, không phải RPG chung chung
- Giữ tiếng Việt xuyên suốt
- Mỗi nghề phải có lệnh riêng, không dùng chung

## Gotchas

- Khi đổi vũ khí (`-shop mua vu_khi`), cấp nâng (`vu_khi_cap`) reset về 0
- Lệnh `-am_sat` alias bị đổi thành `as_attack` (tránh conflict nếu có)
- Lệnh `-tam_ma` alias là `tamma` (không phải `tm` để tránh conflict)
- `dung_phu` không có alias `dp2` nữa — đổi thành `use_phu`

## Pointers

- See the `pnpm-workspace` skill for workspace structure
