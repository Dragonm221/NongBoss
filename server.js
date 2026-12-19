require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 1. โครงสร้างข้อมูลออเดอร์ (MongoDB Schema)
const orderSchema = new mongoose.Schema({
  orderCode: { type: String, required: true, unique: true }, // รหัสออเดอร์ เช่น GTZ-1042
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

// 2. เชื่อมต่อ MongoDB (พร้อมระบบสำรองในหน่วยความจำกรณีเทสต์ก่อนต่อ DB)
let isMongoConnected = false;
let mockOrders = [];

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    isMongoConnected = true;
    console.log('✅ เชื่อมต่อ MongoDB สำเร็จ!');
  })
  .catch((err) => {
    console.warn('⚠️ ยังไม่ได้เชื่อมต่อ MongoDB (กำลังรันโหมดจำลองข้อมูลชั่วคราว):', err.message);
  });

// ฟังก์ชันสุ่มรหัสออเดอร์สั้นๆ จำง่าย
function generateOrderCode() {
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `GTZ-${randomNum}`;
}

// ==================== API ENDPOINTS ====================

// [ลูกค้า] สร้างคำสั่งซื้อใหม่ (POST /api/orders)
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

// [ลูกค้า] ค้นหาออเดอร์ด้วยรหัสออเดอร์ หรือ เบอร์โทรศัพท์ (GET /api/orders/track/:keyword)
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

// [แอดมิน] ดึงรายการออเดอร์ทั้งหมด (GET /api/admin/orders)
app.get('/api/admin/orders', async (req, res) => {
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

// [แอดมิน] อัปเดตสถานะออเดอร์ (PATCH /api/admin/orders/:id/status)
app.patch('/api/admin/orders/:id/status', async (req, res) => {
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

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 เซิร์ฟเวอร์ ก๋วยเตี๋ยวซิ่ง รันอยู่ที่ http://localhost:${PORT}`);
});