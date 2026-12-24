// โหลดข้อมูลตะกร้าจาก localStorage เพื่อให้ข้อมูลไม่หายเวลาเปลี่ยนหน้า
let cart = JSON.parse(localStorage.getItem('guaytiew_cart')) || [];

function saveCart() {
  localStorage.setItem('guaytiew_cart', JSON.stringify(cart));
}

function addCustomToCart(itemName, price, soupSelectId, noodleSelectId) {
  const soup = document.getElementById(soupSelectId).value;
  const noodle = document.getElementById(noodleSelectId).value;
  const fullName = `${itemName} (${soup} / ${noodle})`;

  cart.push({ name: fullName, price: price });
  saveCart();
  updateCartUI();
}

function addSideToCart(itemName, price) {
  cart.push({ name: itemName, price: price });
  saveCart();
  updateCartUI();
}

function updateCartUI() {
  const badge = document.getElementById('cartBadge');
  const list = document.getElementById('cartItemsList');
  const totalEl = document.getElementById('cartTotalPrice');

  if (!badge || !list || !totalEl) return;

  badge.innerText = cart.length;

  if (cart.length === 0) {
    list.innerHTML = `<p class="text-secondary text-center my-3">ยังไม่มีรายการในตะกร้า</p>`;
    totalEl.innerText = `฿0`;
    return;
  }

  let html = '<ul class="list-group list-group-flush bg-transparent">';
  let total = 0;

  cart.forEach((item, index) => {
    total += item.price;
    html += `
      <li class="list-group-item bg-transparent text-light border-secondary d-flex justify-content-between align-items-center px-0">
        <div>
          <span class="fw-bold">${item.name}</span>
          <br><small class="text-warning">฿${item.price}</small>
        </div>
        <button class="btn btn-sm btn-outline-danger" onclick="removeItem(${index})">
          <i class="fa-solid fa-trash"></i>
        </button>
      </li>
    `;
  });

  html += '</ul>';
  list.innerHTML = html;
  totalEl.innerText = `฿${total}`;
}

function removeItem(index) {
  cart.splice(index, 1);
  saveCart();
  updateCartUI();
}

// โหลดตะกร้าทันทีเมื่อเปิดหน้าเว็บ
document.addEventListener('DOMContentLoaded', updateCartUI);
// ==================== ระบบตรวจสอบสถานะล็อกอิน ====================
async function checkAuthStatus() {
  const authArea = document.getElementById('authNavArea');
  if (!authArea) return;

  try {
    const res = await fetch('/api/me');
    if (res.ok) {
      const data = await res.json();
      const user = data.user;

      let adminBtn = '';
      if (user.role === 'admin') {
        adminBtn = `
          <a href="admin.html" class="btn btn-danger btn-sm rounded-pill px-3 me-1">
            <i class="fa-solid fa-gauge-high me-1"></i>Admin
          </a>
        `;
      }

      authArea.innerHTML = `
        <div class="d-flex align-items-center gap-2">
          ${adminBtn}
          <span class="text-warning fw-bold small">
            <i class="fa-solid fa-user-circle me-1"></i>${user.username}
          </span>
          <button onclick="logoutUser()" class="btn btn-outline-danger btn-sm rounded-pill px-3">
            ออกจากระบบ
          </button>
        </div>
      `;
    }
  } catch (err) {
    console.log('ยังไม่ได้เข้าสู่ระบบ');
  }
}

async function logoutUser() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.reload();
}

document.addEventListener('DOMContentLoaded', checkAuthStatus);