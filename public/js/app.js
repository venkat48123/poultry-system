const API_URL = 'http://localhost:5000/api';

function logout() {
    localStorage.removeItem('farmSyncAuth');
    window.location.href = '/login.html';
}

let financeChartInstance = null;
let flockChartInstance = null;

// Navigation
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        // Update active class on nav
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        e.currentTarget.classList.add('active');

        // Show target section
        const targetId = e.currentTarget.getAttribute('data-target');
        document.querySelectorAll('.section').forEach(section => {
            section.classList.remove('active');
        });
        document.getElementById(targetId).classList.add('active');

        // Update page title
        document.getElementById('page-title').innerText = e.currentTarget.innerText.trim();

        // Refresh data based on view
        if(targetId === 'dashboard') loadDashboard();
        if(targetId === 'flocks') loadFlocks();
        if(targetId === 'finances') loadFinances();
        if(targetId === 'orders') loadOrders();
    });
});

// Modals
function openModal(id) {
    document.getElementById(id).classList.add('show');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('show');
}

// Utility: Format Currency
const formatMoney = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
};

// Utility: Format Date
const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};

// API: Load Dashboard
async function loadDashboard() {
    try {
        const res = await axios.get(`${API_URL}/analytics`);
        const data = res.data;
        document.getElementById('dash-income').innerText = formatMoney(data.totalIncome);
        document.getElementById('dash-expense').innerText = formatMoney(data.totalExpense);
        document.getElementById('dash-profit').innerText = formatMoney(data.profit);
        
        // Dynamic profit color
        const profitEl = document.getElementById('dash-profit');
        if(data.profit > 0) profitEl.style.color = 'var(--success)';
        else if(data.profit < 0) profitEl.style.color = 'var(--danger)';
        else profitEl.style.color = 'var(--dark)';

        document.getElementById('dash-birds').innerText = data.totalBirds.toLocaleString();
        
        loadCharts(); // Render graphs
    } catch (err) {
        console.error('Error loading dashboard', err);
    }
}

async function loadCharts() {
    try {
        const [financeRes, flockRes] = await Promise.all([
            axios.get(`${API_URL}/finances`),
            axios.get(`${API_URL}/flocks`)
        ]);
        
        let income = 0; let expense = 0;
        financeRes.data.forEach(f => {
            if (f.type === 'Income') income += f.amount;
            else expense += f.amount;
        });

        let active = 0; let sold = 0;
        flockRes.data.forEach(f => {
            if(f.status === 'Active') active += f.currentCount;
            else sold += (f.initialCount - f.currentCount) || f.initialCount; 
        });

        const ctxF = document.getElementById('financeChart').getContext('2d');
        if(financeChartInstance) financeChartInstance.destroy();
        financeChartInstance = new Chart(ctxF, {
            type: 'doughnut',
            data: {
                labels: ['Income', 'Expense'],
                datasets: [{
                    data: [income, expense],
                    backgroundColor: ['#2ecc71', '#e74c3c'],
                    borderWidth: 0
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });

        const ctxB = document.getElementById('flockChart').getContext('2d');
        if(flockChartInstance) flockChartInstance.destroy();
        flockChartInstance = new Chart(ctxB, {
            type: 'pie',
            data: {
                labels: ['Active Birds', 'Sold/Lost'],
                datasets: [{
                    data: [active, sold],
                    backgroundColor: ['#4361ee', '#8d99ae'],
                    borderWidth: 0
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });

    } catch (err) { console.error('Error loading charts', err); }
}

// API: Load Flocks
async function loadFlocks() {
    try {
        const res = await axios.get(`${API_URL}/flocks`);
        const tbody = document.querySelector('#flocksTable tbody');
        tbody.innerHTML = '';
        
        res.data.forEach(flock => {
            const statusClass = flock.status === 'Active' ? 'badge-active' : 'badge-sold';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${flock.batchName}</strong></td>
                <td>${flock.breed}</td>
                <td>${flock.initialCount}</td>
                <td>${flock.currentCount}</td>
                <td>${formatDate(flock.startDate)}</td>
                <td><span class="badge ${statusClass}">${flock.status}</span></td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn btn-edit" onclick="editFlock('${flock._id}', ${flock.currentCount}, '${flock.status}')"><i class="fa-solid fa-pen"></i></button>
                        <button class="action-btn btn-danger" onclick="deleteFlock('${flock._id}')"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) { console.error('Error loading flocks', err); }
}

// API: Load Finances
async function loadFinances() {
    try {
        const res = await axios.get(`${API_URL}/finances`);
        const tbody = document.querySelector('#financesTable tbody');
        tbody.innerHTML = '';
        
        res.data.forEach(finance => {
            const typeClass = finance.type === 'Income' ? 'badge-income' : 'badge-expense';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${formatDate(finance.date)}</td>
                <td><span class="badge ${typeClass}">${finance.type}</span></td>
                <td>${finance.category}</td>
                <td>${finance.description || '-'}</td>
                <td style="font-weight:700; color: ${finance.type === 'Income' ? 'var(--success)' : 'var(--danger)'}">
                    ${finance.type === 'Income' ? '+' : '-'}${formatMoney(finance.amount)}
                </td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn btn-danger" onclick="deleteFinance('${finance._id}')"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) { console.error('Error loading finances', err); }
}

// API: Load Orders
async function loadOrders() {
    try {
        const res = await axios.get(`${API_URL}/orders`);
        const tbody = document.querySelector('#ordersTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        res.data.forEach(order => {
            const statusColor = order.status === 'Pending' ? 'var(--warning)' : (order.status === 'Fulfilled' ? 'var(--success)' : 'var(--danger)');
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${formatDate(order.createdAt)}</td>
                <td><strong>${order.customerUsername}</strong></td>
                <td>${order.productType}</td>
                <td>${order.quantity}</td>
                <td style="font-weight:700; color:var(--dark);">${formatMoney(order.totalPrice)}</td>
                <td><span class="badge" style="background: ${statusColor}22; color: ${statusColor}">${order.status}</span></td>
                <td>
                    ${order.status === 'Pending' ? `<button class="btn btn-primary" style="padding: 5px 10px; font-size: 12px; height: auto;" onclick="fulfillOrder('${order._id}')">Fulfill</button>` : '-'}
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) { console.error('Error loading orders', err); }
}

async function fulfillOrder(id) {
    if(confirm('Mark this order as fulfilled?')) {
        try {
            await axios.put(`${API_URL}/orders/${id}`, { status: 'Fulfilled' });
            loadOrders();
        } catch (err) { alert('Error fulfilling order'); }
    }
}

// Form Submissions
document.getElementById('flockForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        batchName: document.getElementById('flockBatchName').value,
        breed: document.getElementById('flockBreed').value,
        initialCount: parseInt(document.getElementById('flockCount').value),
        startDate: document.getElementById('flockDate').value
    };
    try {
        await axios.post(`${API_URL}/flocks`, payload);
        closeModal('flockModal');
        document.getElementById('flockForm').reset();
        loadFlocks();
        loadDashboard();
    } catch (err) { alert('Error adding flock'); }
});

document.getElementById('financeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        type: document.getElementById('financeType').value,
        category: document.getElementById('financeCategory').value,
        amount: parseFloat(document.getElementById('financeAmount').value),
        date: document.getElementById('financeDate').value,
        description: document.getElementById('financeDesc').value
    };
    try {
        await axios.post(`${API_URL}/finances`, payload);
        closeModal('financeModal');
        document.getElementById('financeForm').reset();
        loadFinances();
        loadDashboard();
    } catch (err) { alert('Error adding finance record'); }
});

// Edit & Delete Flock
function editFlock(id, currentCount, status) {
    document.getElementById('editFlockId').value = id;
    document.getElementById('editFlockCount').value = currentCount;
    document.getElementById('editFlockStatus').value = status;
    openModal('editFlockModal');
}

document.getElementById('editFlockForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editFlockId').value;
    const payload = {
        currentCount: parseInt(document.getElementById('editFlockCount').value),
        status: document.getElementById('editFlockStatus').value
    };
    try {
        await axios.put(`${API_URL}/flocks/${id}`, payload);
        closeModal('editFlockModal');
        loadFlocks();
        loadDashboard();
    } catch (err) { alert('Error updating flock'); }
});

async function deleteFlock(id) {
    if(confirm('Are you sure you want to delete this flock?')) {
        try {
            await axios.delete(`${API_URL}/flocks/${id}`);
            loadFlocks();
            loadDashboard();
        } catch (err) { alert('Error deleting flock'); }
    }
}

// Delete Finance
async function deleteFinance(id) {
    if(confirm('Are you sure you want to delete this record?')) {
        try {
            await axios.delete(`${API_URL}/finances/${id}`);
            loadFinances();
            loadDashboard();
        } catch (err) { alert('Error deleting finance record'); }
    }
}

// Initialize
window.onload = () => {
    loadDashboard();
};
