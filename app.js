// Wrap in IIFE to prevent variable redeclaration errors
(function () {
    'use strict';

    // ===== Supabase Configuration =====
    const SUPABASE_URL = 'https://cqnyrmvwsbhbtnriuyur.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxbnlybXZ3c2JoYnRucml1eXVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MzQ3MjksImV4cCI6MjA4MzIxMDcyOX0.tHB9Ud4AP1k_WRfJDPPFiV8Xy1sXJCFRyeAq-Q7a4lU';

    // Initialize Supabase client
    const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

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
    const STORAGE_KEY = 'pip_bruno_cache';

    // ===== Initialize App =====
    document.addEventListener('DOMContentLoaded', async () => {
        await loadData();
        setupEventListeners();
        applyFilters();
    });

    // ===== Data Loading =====
    async function loadData() {
        showLoading(true);

        try {
            // Load students from Supabase
            const { data: students, error } = await supabaseClient
                .from('students')
                .select('*')
                .order('sekolah', { ascending: true })
                .order('nama', { ascending: true });

            if (error) throw error;

            if (students && students.length > 0) {
                // Map database columns to app format
                appData.students = students.map(s => ({
                    id: s.id,
                    npsn: s.npsn,
                    sekolah: s.sekolah,
                    nama: s.nama,
                    nisn: s.nisn,
                    kelas: s.kelas,
                    namaIbu: s.nama_ibu,
                    statusAktivasi: s.status_aktivasi,
                    hasilPengecekan: s.hasil_pengecekan,
                    updatedBy: s.updated_by,
                    updatedAt: s.updated_at
                }));

                // Extract unique schools
                const schoolsMap = {};
                students.forEach(s => {
                    if (s.npsn && s.sekolah) {
                        schoolsMap[s.npsn] = s.sekolah;
                    }
                });
                appData.schools = Object.entries(schoolsMap)
                    .map(([npsn, name]) => ({ npsn, name }))
                    .sort((a, b) => a.name.localeCompare(b.name));

                appData.lastUpdated = new Date().toISOString();

                // Cache locally
                localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));

                console.log(`Loaded ${students.length} students from Supabase`);
                showToast(`✅ Loaded ${students.length} siswa dari server`);
            } else {
                // Try loading from cache
                const cached = localStorage.getItem(STORAGE_KEY);
                if (cached) {
                    appData = JSON.parse(cached);
                    console.log('Loaded from cache');
                }
            }
        } catch (err) {
            console.error('Error loading data:', err);
            // Fallback to cache
            const cached = localStorage.getItem(STORAGE_KEY);
            if (cached) {
                appData = JSON.parse(cached);
                showToast('⚠️ Offline mode - menggunakan cache');
            }
        }

        populateSchoolFilter();
        showLoading(false);
    }

    function showLoading(show) {
        const existingLoader = document.getElementById('loadingOverlay');
        if (show) {
            if (!existingLoader) {
                const loader = document.createElement('div');
                loader.id = 'loadingOverlay';
                loader.innerHTML = `
                <div class="loading-spinner">
                    <div class="spinner"></div>
                    <p>Memuat data...</p>
                </div>
            `;
                loader.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0,0,0,0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 3000;
            `;
                loader.querySelector('.loading-spinner').style.cssText = `
                background: white;
                padding: 30px 50px;
                border-radius: 12px;
                text-align: center;
            `;
                document.body.appendChild(loader);
            }
        } else {
            if (existingLoader) existingLoader.remove();
        }
    }

    async function saveToServer(student) {
        try {
            const { error } = await supabaseClient
                .from('students')
                .update({
                    status_aktivasi: student.statusAktivasi || '',
                    hasil_pengecekan: student.hasilPengecekan || '',
                    updated_by: student.updatedBy || '',
                    updated_at: new Date().toISOString()
                })
                .eq('id', student.id);

            if (error) throw error;

            // Update cache
            localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
            return true;
        } catch (err) {
            console.error('Error saving:', err);
            return false;
        }
    }

    function populateSchoolFilter() {
        const select = document.getElementById('schoolFilter');
        select.innerHTML = `<option value="">Semua Sekolah (${appData.schools.length})</option>`;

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

    async function saveEdit() {
        if (!editingStudentId) return;

        const studentIndex = appData.students.findIndex(s => s.id === editingStudentId);
        if (studentIndex === -1) return;

        // Update local data
        appData.students[studentIndex].statusAktivasi = document.getElementById('editStatus').value;
        appData.students[studentIndex].hasilPengecekan = document.getElementById('editHasil').value;
        appData.students[studentIndex].updatedBy = document.getElementById('editBy').value;
        appData.students[studentIndex].updatedAt = new Date().toISOString();

        // Show saving state
        const saveBtn = document.querySelector('.modal-footer .btn-primary');
        const originalText = saveBtn.innerHTML;
        saveBtn.innerHTML = '⏳ Menyimpan...';
        saveBtn.disabled = true;

        // Save to server
        const saved = await saveToServer(appData.students[studentIndex]);

        saveBtn.innerHTML = originalText;
        saveBtn.disabled = false;

        applyFilters();
        closeModal();

        // Show success feedback
        if (saved) {
            showToast('✅ Data berhasil disimpan!');
        } else {
            showToast('⚠️ Gagal menyimpan ke server');
        }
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
        if (message.includes('⚠️')) {
            toast.style.background = '#f59e0b';
        }
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // ===== Import/Export =====
    async function handleImport(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const importedData = JSON.parse(e.target.result);
                if (importedData.students && importedData.students.length > 0) {
                    showLoading(true);

                    // Map to database format
                    const studentsToInsert = importedData.students.map(s => ({
                        id: s.id,
                        npsn: s.npsn,
                        sekolah: s.sekolah,
                        nama: s.nama,
                        nisn: s.nisn,
                        kelas: s.kelas,
                        nama_ibu: s.namaIbu,
                        status_aktivasi: s.statusAktivasi || '',
                        hasil_pengecekan: s.hasilPengecekan || '',
                        updated_by: s.updatedBy || '',
                        updated_at: s.updatedAt || new Date().toISOString()
                    }));

                    // Insert to Supabase in batches
                    const batchSize = 100;
                    for (let i = 0; i < studentsToInsert.length; i += batchSize) {
                        const batch = studentsToInsert.slice(i, i + batchSize);
                        const { error } = await supabaseClient
                            .from('students')
                            .upsert(batch, { onConflict: 'id' });

                        if (error) {
                            console.error('Batch insert error:', error);
                        }
                        showToast(`⏳ Importing... ${Math.min(i + batchSize, studentsToInsert.length)}/${studentsToInsert.length}`);
                    }

                    // Reload data
                    await loadData();
                    applyFilters();
                    showLoading(false);
                    showToast('✅ Data berhasil diimport ke server!');
                } else {
                    alert('Format file tidak valid');
                }
            } catch (err) {
                showLoading(false);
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

    // ===== Export to Excel (XLSX) =====
    function exportExcel() {
        // Use filtered data or all data based on current filter
        const dataToExport = filteredStudents.length > 0 ? filteredStudents : appData.students;

        // Prepare data array with headers matching original Excel format
        const wsData = [
            ['No', 'npsn', 'nomenklatur', 'kelas', 'nama_pd', 'nama_ibu_kandung', 'nisn', 'status_aktivasi', 'hasil_pengecekan']
        ];

        dataToExport.forEach((s, i) => {
            wsData.push([
                i + 1,
                s.npsn,
                s.sekolah,
                s.kelas,
                s.nama,
                s.namaIbu || '',
                s.nisn,
                s.statusAktivasi || '',
                s.hasilPengecekan || ''
            ]);
        });

        // Create workbook and worksheet using SheetJS
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(wsData);

        // Set column widths
        ws['!cols'] = [
            { wch: 5 },   // No
            { wch: 10 },  // npsn
            { wch: 30 },  // nomenklatur
            { wch: 8 },   // kelas
            { wch: 35 },  // nama_pd
            { wch: 25 },  // nama_ibu_kandung
            { wch: 12 },  // nisn
            { wch: 20 },  // status_aktivasi
            { wch: 25 }   // hasil_pengecekan
        ];

        XLSX.utils.book_append_sheet(wb, ws, 'Data PIP');

        // Generate and download XLSX file
        const filename = `pip_bruno_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, filename);

        showToast('📊 Data berhasil diexport ke Excel!');
    }

    // ===== Refresh from Server =====
    async function refreshData() {
        await loadData();
        applyFilters();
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
    .spinner {
        width: 40px;
        height: 40px;
        border: 4px solid #f3f3f3;
        border-top: 4px solid #4f46e5;
        border-radius: 50%;
        animation: spin 1s linear infinite;
        margin: 0 auto 10px;
    }
    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
`;
    document.head.appendChild(style);

    // Expose functions globally for HTML onclick handlers
    window.refreshData = refreshData;
    window.applyFilters = applyFilters;
    window.openEditModal = openEditModal;
    window.closeModal = closeModal;
    window.saveEdit = saveEdit;
    window.exportData = exportData;
    window.exportExcel = exportExcel;
    window.printFiltered = printFiltered;
    window.goToPage = goToPage;

})(); // End IIFE
