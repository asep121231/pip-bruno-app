// ===== Global State =====
let appData = {
    lastUpdated: null,
    schools: [],
    students: []
};
let filteredStudents = [];
let currentPage = 1;
let editingStudentId = null;
const ITEMS_PER_PAGE = 25;
const STORAGE_KEY = 'pip_bruno_data';

// ===== Initialize App =====
document.addEventListener('DOMContentLoaded', async () => {
    await loadData();
    setupEventListeners();
    applyFilters();
});

// ===== Data Loading =====
async function loadData() {
    // Try localStorage first
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
        try {
            appData = JSON.parse(savedData);
            console.log('Data loaded from localStorage');
        } catch (e) {
            console.error('Error parsing localStorage data:', e);
        }
    }
    
    // If no localStorage data, try loading from JSON file
    if (!appData.students || appData.students.length === 0) {
        try {
            const response = await fetch('data/pip_bruno.json');
            if (response.ok) {
                appData = await response.json();
                saveToLocalStorage();
                console.log('Data loaded from JSON file');
            }
        } catch (e) {
            console.error('Error loading JSON file:', e);
        }
    }
    
    populateSchoolFilter();
}

function saveToLocalStorage() {
    appData.lastUpdated = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

function populateSchoolFilter() {
    const select = document.getElementById('schoolFilter');
    select.innerHTML = '<option value="">Semua Sekolah (28)</option>';
    
    appData.schools.forEach(school => {
        const count = appData.students.filter(s => s.npsn === school.npsn).length;
        const option = document.createElement('option');
        option.value = school.npsn;
        option.textContent = `${school.name} (${count})`;
        select.appendChild(option);
    });
}

// ===== Event Listeners =====
function setupEventListeners() {
    // Import file
    document.getElementById('importFile').addEventListener('change', handleImport);
    
    // Close modal on outside click
    document.getElementById('editModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            closeModal();
        }
    });
    
    // Enter key to save
    document.getElementById('editModal').addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.target.matches('textarea')) {
            saveEdit();
        }
    });
}

// ===== Filtering =====
function applyFilters() {
    const schoolFilter = document.getElementById('schoolFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;
    const searchQuery = document.getElementById('searchInput').value.toLowerCase().trim();
    
    filteredStudents = appData.students.filter(student => {
        // School filter
        if (schoolFilter && student.npsn !== schoolFilter) return false;
        
        // Status filter
        if (statusFilter) {
            if (statusFilter === '' && student.statusAktivasi) return false;
            if (statusFilter !== '' && student.statusAktivasi !== statusFilter) return false;
        }
        
        // Search filter
        if (searchQuery) {
            const searchFields = [
                student.nama,
                student.nisn,
                student.sekolah
            ].join(' ').toLowerCase();
            if (!searchFields.includes(searchQuery)) return false;
        }
        
        return true;
    });
    
    currentPage = 1;
    updateStatistics();
    renderTable();
    renderPagination();
}

// ===== Statistics =====
function updateStatistics() {
    const students = filteredStudents;
    
    const total = students.length;
    const activated = students.filter(s => s.statusAktivasi === 'Sudah Aktivasi').length;
    const process = students.filter(s => 
        s.statusAktivasi === 'Proses Berkas Masuk Bank' || 
        s.statusAktivasi === 'Berkas Belum Masuk Bank'
    ).length;
    const pending = students.filter(s => 
        s.statusAktivasi === 'Belum Aktivasi' || !s.statusAktivasi
    ).length;
    
    document.getElementById('statTotal').textContent = total;
    document.getElementById('statActivated').textContent = activated;
    document.getElementById('statProcess').textContent = process;
    document.getElementById('statPending').textContent = pending;
}

// ===== Table Rendering =====
function renderTable() {
    const tbody = document.getElementById('tableBody');
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const pageStudents = filteredStudents.slice(startIndex, endIndex);
    
    document.getElementById('resultsCount').textContent = 
        `Menampilkan ${startIndex + 1}-${Math.min(endIndex, filteredStudents.length)} dari ${filteredStudents.length} data`;
    
    if (pageStudents.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 40px; color: var(--gray-500);">
                    Tidak ada data yang sesuai filter
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = pageStudents.map((student, index) => `
        <tr>
            <td>${startIndex + index + 1}</td>
            <td>${student.npsn}</td>
            <td>${student.sekolah}</td>
            <td><strong>${student.nama}</strong></td>
            <td>${student.nisn}</td>
            <td>${student.kelas}</td>
            <td>${getStatusBadge(student.statusAktivasi)}</td>
            <td>${student.hasilPengecekan || '-'}</td>
            <td class="no-print">
                <button class="btn btn-primary btn-sm" onclick="openEditModal('${student.id}')">
                    ✏️ Edit
                </button>
            </td>
        </tr>
    `).join('');
}

function getStatusBadge(status) {
    if (!status) {
        return '<span class="status-badge status-empty">Belum Diisi</span>';
    }
    
    let className = 'status-empty';
    if (status === 'Sudah Aktivasi') {
        className = 'status-activated';
    } else if (status === 'Proses Berkas Masuk Bank') {
        className = 'status-process';
    } else if (status === 'Berkas Belum Masuk Bank') {
        className = 'status-process';
    } else if (status === 'Belum Aktivasi') {
        className = 'status-pending';
    }
    
    return `<span class="status-badge ${className}">${status}</span>`;
}

// ===== Pagination =====
function renderPagination() {
    const totalPages = Math.ceil(filteredStudents.length / ITEMS_PER_PAGE);
    const pagination = document.getElementById('pagination');
    
    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }
    
    let html = '';
    
    // Previous button
    html += `<button ${currentPage === 1 ? 'disabled' : ''} onclick="goToPage(${currentPage - 1})">← Prev</button>`;
    
    // Page numbers
    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);
    
    if (startPage > 1) {
        html += `<button onclick="goToPage(1)">1</button>`;
        if (startPage > 2) html += `<button disabled>...</button>`;
    }
    
    for (let i = startPage; i <= endPage; i++) {
        html += `<button class="${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    }
    
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) html += `<button disabled>...</button>`;
        html += `<button onclick="goToPage(${totalPages})">${totalPages}</button>`;
    }
    
    // Next button
    html += `<button ${currentPage === totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage + 1})">Next →</button>`;
    
    pagination.innerHTML = html;
}

function goToPage(page) {
    currentPage = page;
    renderTable();
    renderPagination();
    window.scrollTo({ top: document.querySelector('.table-container').offsetTop - 100, behavior: 'smooth' });
}

// ===== Modal =====
function openEditModal(studentId) {
    editingStudentId = studentId;
    const student = appData.students.find(s => s.id === studentId);
    
    if (!student) return;
    
    document.getElementById('modalNama').textContent = student.nama;
    document.getElementById('modalNisn').textContent = student.nisn;
    document.getElementById('modalSekolah').textContent = student.sekolah;
    document.getElementById('editStatus').value = student.statusAktivasi || '';
    document.getElementById('editHasil').value = student.hasilPengecekan || '';
    document.getElementById('editBy').value = student.updatedBy || '';
    
    document.getElementById('editModal').classList.add('active');
}

function closeModal() {
    document.getElementById('editModal').classList.remove('active');
    editingStudentId = null;
}

function saveEdit() {
    if (!editingStudentId) return;
    
    const studentIndex = appData.students.findIndex(s => s.id === editingStudentId);
    if (studentIndex === -1) return;
    
    appData.students[studentIndex].statusAktivasi = document.getElementById('editStatus').value;
    appData.students[studentIndex].hasilPengecekan = document.getElementById('editHasil').value;
    appData.students[studentIndex].updatedBy = document.getElementById('editBy').value;
    appData.students[studentIndex].updatedAt = new Date().toISOString();
    
    saveToLocalStorage();
    applyFilters();
    closeModal();
    
    // Show success feedback
    showToast('✅ Data berhasil disimpan!');
}

// ===== Toast Notification =====
function showToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 12px 24px;
        border-radius: 8px;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 2000;
        animation: slideIn 0.3s ease;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 2000);
}

// ===== Import/Export =====
function handleImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const importedData = JSON.parse(e.target.result);
            if (importedData.students && importedData.schools) {
                appData = importedData;
                saveToLocalStorage();
                populateSchoolFilter();
                applyFilters();
                showToast('✅ Data berhasil diimport!');
            } else {
                alert('Format file tidak valid');
            }
        } catch (err) {
            alert('Error membaca file: ' + err.message);
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function exportData() {
    const dataStr = JSON.stringify(appData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pip_bruno_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📥 Data berhasil diexport!');
}

// ===== Print =====
function printFiltered() {
    const schoolFilter = document.getElementById('schoolFilter');
    const schoolName = schoolFilter.options[schoolFilter.selectedIndex].text;
    
    const printContainer = document.getElementById('printContainer');
    printContainer.innerHTML = `
        <div class="print-header">
            <h1>DATA STATUS AKTIVASI PIP</h1>
            <p>Kecamatan Bruno - Kabupaten Purworejo</p>
            <p><strong>${schoolFilter.value ? schoolName : 'Semua Sekolah'}</strong></p>
            <p>Dicetak: ${new Date().toLocaleDateString('id-ID', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            })}</p>
        </div>
    `;
    
    window.print();
}

// ===== CSS for Toast Animation =====
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);
