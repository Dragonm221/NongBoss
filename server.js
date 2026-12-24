require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const cors = require('cors');
const User = require('./model/user');

const app = express();

// 1. ตั้งค่า Middleware พื้นฐาน (วางไว้บนสุดก่อน API)
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'nongboss-secret-key-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 24 } // 24 ชม.
}));

// 2. เชื่อมต่อ MongoDB Atlas (รองรับทั้งชื่อ MONGO_URI และ MONGODB_URI ในไฟล์ .env)
let isMongoConnected = false;
let mockOrders = [];
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

mongoose.connect(mongoUri)
  .then(async () => {
    isMongoConnected = true;
    console.log('✅ เชื่อมต่อ MongoDB Atlas สำเร็จ!');

    // สร้างบัญชี Admin เริ่มต้นอัตโนมัติถ้ายังไม่มีในฐานข้อมูล
    const adminExists = await User.findOne({ username: 'admin' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('admin1234', 10);
      await User.create({
        username: 'admin',
        password: hashedPassword,
        role: 'admin'
      });
      console.log('👑 สร้างบัญชี Admin เริ่มต้นแล้ว (admin / admin1234)');
    }
  })
  .catch((err) => {
    console.warn('⚠️ ยังไม่ได้เชื่อมต่อ MongoDB (กำลังรันโหมดจำลองข้อมูลชั่วคราว):', err.message);
  });

// 3. Middleware ตรวจสอบสิทธิ์
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อน' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น' });
  }
  next();
}

// ป้องกันการเข้าหน้า admin.html โดยตรง (ต้องอยู่ก่อน express.static)
app.get('/admin.html', (req, res, next) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.redirect('/admin-login.html');
  }
  next();
});

// เปิดให้เข้าถึงไฟล์หน้าเว็บในโฟลเดอร์ public
app.use(express.static('public'));

// ==================== API ระบบสมาชิก (Auth) ====================

// สมัครสมาชิก (User ทั่วไป)
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password || password.length < 4) {
      return res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่านอย่างน้อย 4 ตัวอักษร' });
    }

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(409).json({ error: 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      username,
      password: hashedPassword,
      role: 'user'
    });

    res.status(201).json({ message: 'สมัครสมาชิกสำเร็จ' });
  } catch (err) {
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการสมัครสมาชิก' });
  }
});

// เข้าสู่ระบบ (User ทั่วไป)
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }

    req.session.user = { id: user._id, username: user.username, role: user.role };
    res.json({ message: 'เข้าสู่ระบบสำเร็จ', user: req.session.user });
  } catch (err) {
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' });
  }
});

// เข้าสู่ระบบ (เฉพาะ Admin)
app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const admin = await User.findOne({ username, role: 'admin' });

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่าน Admin ไม่ถูกต้อง' });
    }

    req.session.user = { id: admin._id, username: admin.username, role: admin.role };
    res.json({ message: 'เข้าสู่ระบบ Admin สำเร็จ', user: req.session.user });
  } catch (err) {
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' });
  }
});

// ตรวจสอบสถานะการล็อกอิน
app.get('/api/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ loggedIn: false });
  }
  res.json({ loggedIn: true, user: req.session.user });
});

// ออกจากระบบ
app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'ออกจากระบบเรียบร้อย' });
  });
});

// ==================== โครงสร้างข้อมูลออเดอร์ ====================

const orderSchema = new mongoose.Schema({
  orderCode: { type: String, required: true, unique: true },
  customer: {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    district: { type: String, required: true },
    postalCode: { type: String, required: true }
  },
  items: [
    {
      name: { type: String, required: true },
      price: { type: Number, required: true }
    }
  ],
  totalPrice: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['QR PromptPay', 'Cash on Delivery'], required: true },
  status: {
    type: String,
    enum: ['รอรับออเดอร์', 'กำลังปรุงซุปซิ่ง', 'เรือซิ่งกำลังจัดส่ง', 'จัดส่งสำเร็จ', 'ยกเลิก'],
    default: 'รอรับออเดอร์'
  },
  createdAt: { type: Date, default: Date.now }
});

const Order = mongoose.model('Order', orderSchema);

function generateOrderCode() {
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `GTZ-${randomNum}`;
}

// ==================== API ออเดอร์ ====================

// [ลูกค้า] สร้างคำสั่งซื้อใหม่
app.post('/api/orders', async (req, res) => {
  try {
    const { customer, items, totalPrice, paymentMethod } = req.body;
    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'ไม่มีรายการอาหารในตะกร้า' });
    }

    const orderData = {
      orderCode: generateOrderCode(),
      customer,
      items,
      totalPrice,
      paymentMethod,
      status: 'รอรับออเดอร์',
      createdAt: new Date()
    };

    if (isMongoConnected) {
      const newOrder = new Order(orderData);
      await newOrder.save();
      return res.status(201).json({ message: 'บันทึกออเดอร์ลง MongoDB สำเร็จ', order: newOrder });
    } else {
      orderData._id = Date.now().toString();
      mockOrders.unshift(orderData);
      return res.status(201).json({ message: 'บันทึกออเดอร์ (โหมดจำลอง) สำเร็จ', order: orderData });
    }
  } catch (error) {
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการสร้างออเดอร์', error: error.message });
  }
});

// [ลูกค้า] ค้นหาออเดอร์
app.get('/api/orders/track/:keyword', async (req, res) => {
  try {
    const keyword = req.params.keyword.trim().toUpperCase();
    if (isMongoConnected) {
      const orders = await Order.find({
        $or: [
          { orderCode: keyword },
          { 'customer.phone': req.params.keyword.trim() }
        ]
      }).sort({ createdAt: -1 });
      return res.json(orders);
    } else {
      const orders = mockOrders.filter(
        o => o.orderCode === keyword || o.customer.phone === req.params.keyword.trim()
      );
      return res.json(orders);
    }
  } catch (error) {
    res.status(500).json({ message: 'ค้นหาข้อมูลผิดพลาด', error: error.message });
  }
});

// [แอดมิน] ดึงรายการออเดอร์ทั้งหมด (ล็อกสิทธิ์เฉพาะ Admin)
app.get('/api/admin/orders', requireAdmin, async (req, res) => {
  try {
    if (isMongoConnected) {
      const orders = await Order.find().sort({ createdAt: -1 });
      return res.json(orders);
    } else {
      return res.json(mockOrders);
    }
  } catch (error) {
    res.status(500).json({ message: 'ดึงข้อมูลออเดอร์ไม่สำเร็จ', error: error.message });
  }
});

// [แอดมิน] อัปเดตสถานะออเดอร์ (ล็อกสิทธิ์เฉพาะ Admin)
app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    if (isMongoConnected) {
      const updated = await Order.findByIdAndUpdate(id, { status }, { new: true });
      return res.json({ message: 'อัปเดตสถานะสำเร็จ', order: updated });
    } else {
      const index = mockOrders.findIndex(o => o._id === id);
      if (index !== -1) {
        mockOrders[index].status = status;
        return res.json({ message: 'อัปเดตสถานะสำเร็จ', order: mockOrders[index] });
      }
      return res.status(404).json({ message: 'ไม่พบออเดอร์' });
    }
  } catch (error) {
    res.status(500).json({ message: 'อัปเดตสถานะไม่สำเร็จ', error: error.message });
  }
});

<<<<<<< HEAD

// [แอดมิน] แก้ไขข้อมูลออเดอร์ทั้งชุดด้วย PUT + Path Parameter (:id) และ req.body
app.put('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { customer, items, totalPrice, paymentMethod, status } = req.body;

    if (isMongoConnected) {
      const updated = await Order.findByIdAndUpdate(
        id,
        { customer, items, totalPrice, paymentMethod, status },
        { new: true, runValidators: true }
      );
      if (!updated) return res.status(404).json({ message: 'ไม่พบออเดอร์' });
      return res.json({ message: 'แก้ไขข้อมูลออเดอร์สำเร็จ', order: updated });
    } else {
      const index = mockOrders.findIndex(o => o._id === id);
      if (index === -1) return res.status(404).json({ message: 'ไม่พบออเดอร์' });
      mockOrders[index] = { ...mockOrders[index], customer, items, totalPrice, paymentMethod, status };
      return res.json({ message: 'แก้ไขข้อมูลออเดอร์ (โหมดจำลอง) สำเร็จ', order: mockOrders[index] });
    }
  } catch (error) {
    res.status(500).json({ message: 'แก้ไขข้อมูลออเดอร์ไม่สำเร็จ', error: error.message });
  }
});

// [แอดมิน] ลบออเดอร์ด้วย DELETE + Path Parameter (:id)
app.delete('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (isMongoConnected) {
      const deleted = await Order.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ message: 'ไม่พบออเดอร์ที่จะลบ' });
      return res.json({ message: 'ลบออเดอร์สำเร็จ', deletedId: id });
    } else {
      const index = mockOrders.findIndex(o => o._id === id);
      if (index === -1) return res.status(404).json({ message: 'ไม่พบออเดอร์ที่จะลบ' });
      mockOrders.splice(index, 1);
      return res.json({ message: 'ลบออเดอร์ (โหมดจำลอง) สำเร็จ', deletedId: id });
    }
  } catch (error) {
    res.status(500).json({ message: 'ลบออเดอร์ไม่สำเร็จ', error: error.message });
  }
});

=======
>>>>>>> 33ce848e80381d5b53e10883d27afc2ecae97d4c
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 เซิร์ฟเวอร์ ก๋วยเตี๋ยวซิ่ง รันอยู่ที่ http://localhost:${PORT}`);
});