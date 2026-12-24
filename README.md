# ก๋วยเตี๋ยวซิ่ง (Guay Tiew Zing)

ระบบเว็บสั่งก๋วยเตี๋ยวเรือซิ่งและจัดการออเดอร์ พัฒนาโดยนักศึกษาสถาบันการจัดการปัญญาภิวัฒน์ (PIM) รายวิชา Full Stack Web Development รองรับการสั่งอาหารผ่านหน้าเว็บ การติดตามสถานะของลูกค้า การเข้าสู่ระบบสมาชิก/แอดมิน การจัดการออเดอร์ (CRUD ครบ GET, POST, PUT, DELETE) และเชื่อมต่อ MongoDB Atlas

## โครงสร้างโปรเจกต์

```text
NongBoss-main/
├── README.md
├── .gitignore
├── .env.example
├── package.json
├── package-lock.json
├── server.js
├── model/
│   └── user.js
└── public/
    ├── index.html
    ├── checkout.html
    ├── track.html
    ├── admin.html
    ├── admin-login.html
    ├── login.html
    ├── about.html
    ├── script.js
    ├── styles.css
    ├── qr-code.jpg
    ├── menu.pdf
    ├── menu (1).pdf
    └── images/
        ├── member1.jpg
        ├── member2.jpg
        ├── member3.jpg
        ├── member4.jpg
        └── member5.jpg
```

## รายชื่อสมาชิกและหน้าที่รับผิดชอบ

| ลำดับ | ชื่อ-นามสกุล (ชื่อเล่น) | บทบาท / หน้าที่ | GitHub Portfolio |
| :--- | :--- | :--- | :--- |
| 1 | วรปรัชญ์ เทศนา (ธีม) | Project Leader & Full-Stack — วางโครงสร้างเว็บ ออกแบบสถาปัตยกรรม และพัฒนา Front-end ด้วย Bootstrap | https://6840010929worapratthesana.github.io/resume/ |
| 2 | ศุภณัฐ ใยขาว (เคน) | UI/UX Designer — ออกแบบธีมไทยเรือซิ่ง โทนสี กราฟิก และ Responsive Layout | https://kenken2629-beep.github.io/Project/ |
| 3 | นฤพนธ์ ติยพงศ์พัฒนา (เดียว) | Content & Marketing — เรียบเรียงเนื้อหา เมนูอาหาร และคอนเทนต์ประชาสัมพันธ์ | https://x4z0.github.io/Resume/ |
| 4 | วัชพล ภิรมย์นา (ดรีม) | Backend & Database — ดูแลฐานข้อมูล ระบบจัดการออเดอร์หลังบ้าน และระบบจำลองการจัดส่ง | https://dragonm221.github.io/My-Resume/ |
| 5 | ชินโชติ สิทธิเวช (เปา) | QA & System Tester — ตรวจสอบคุณภาพ ทดสอบตะกร้าสินค้า และแก้ไขบั๊กภายในเว็บไซต์ | https://chinachot12-afk.github.io/resume/ |

## วิธีติดตั้งและรันระบบ

1. ติดตั้ง dependencies:
   ```bash
   npm install
   ```
2. สร้างไฟล์ `.env` จาก `.env.example` แล้วตั้งค่าพอร์ต, Session Secret และ Connection String ของ MongoDB:
   ```env
   PORT=5000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/guaytiew_zing?retryWrites=true&w=majority
   SESSION_SECRET=your-secret-key
   ```
3. รันเซิร์ฟเวอร์ (ให้บริการไฟล์หน้าเว็บจาก `public/` ด้วย `express.static` และเปิด REST API):
   ```bash
   npm start
   ```
4. เปิดใช้งานผ่านเบราว์เซอร์:
   - หน้าร้านลูกค้า: `http://localhost:5000/index.html`
   - เข้าสู่ระบบสมาชิก: `http://localhost:5000/login.html`
   - ชำระเงิน: `http://localhost:5000/checkout.html`
   - ติดตามสถานะออเดอร์: `http://localhost:5000/track.html`
   - เข้าสู่ระบบแอดมิน: `http://localhost:5000/admin-login.html` (บัญชีเริ่มต้น: `admin` / `admin1234`)
   - แอดมินจัดการออเดอร์: `http://localhost:5000/admin.html`
   - เกี่ยวกับเราและทีมงาน: `http://localhost:5000/about.html`

## รายการ REST API

### ระบบสมาชิก (Auth)
| Method | Endpoint | คำอธิบาย | Parameters / Body |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/register` | สมัครสมาชิกทั่วไป | Body: `username`, `password` |
| `POST` | `/api/login` | เข้าสู่ระบบสมาชิก | Body: `username`, `password` |
| `POST` | `/api/admin/login` | เข้าสู่ระบบผู้ดูแลระบบ (Admin) | Body: `username`, `password` |
| `GET` | `/api/me` | ตรวจสอบสถานะการเข้าสู่ระบบ | Session cookie |
| `POST` | `/api/logout` | ออกจากระบบ | Session cookie |

### ระบบจัดการออเดอร์ (CRUD)
| Method | Endpoint | คำอธิบาย | Parameters / Body |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders` | สร้างคำสั่งซื้อใหม่ | Body: `customer`, `items`, `totalPrice`, `paymentMethod` |
| `GET` | `/api/orders/track/:keyword` | ค้นหาออเดอร์ด้วยรหัสหรือเบอร์โทร | Path: `keyword` |
| `GET` | `/api/admin/orders` | ดึงรายการออเดอร์ทั้งหมด (Admin) | Session cookie |
| `PATCH` | `/api/admin/orders/:id/status` | อัปเดตสถานะออเดอร์ (Admin) | Path: `id`, Body: `status` |
| `PUT` | `/api/admin/orders/:id` | แก้ไขข้อมูลออเดอร์ทั้งชุด (Admin) | Path: `id`, Body: `customer`, `items`, `totalPrice`, `paymentMethod`, `status` |
| `DELETE` | `/api/admin/orders/:id` | ลบคำสั่งซื้อถาวร (Admin) | Path: `id` |
