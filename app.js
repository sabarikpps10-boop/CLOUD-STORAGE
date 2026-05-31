/* ==========================================================================
   SABARI CLOUD STORAGE - APPLICATION STATE & RUNTIME LOGIC
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // ---------------------------------------------------------
    // 1. Initial State & VFS Configuration
    // ---------------------------------------------------------
    const MAX_STORAGE_BYTES = 512 * 1024 * 1024; // 512 MB Vault Capacity
    let vfs = [];
    let currentFolderId = null; // null represents ROOT directory
    let currentNav = 'all';     // 'all' | 'recents' | 'favorites' | 'trash'
    let currentCategory = null; // null | 'images' | 'documents' | 'media' | 'others'
    let currentView = 'grid';   // 'grid' | 'list'
    let searchQuery = '';

    // Standard high-fidelity mock files and directories
    const DEFAULT_VFS = [
        // Folders at Root level
        { id: 'fol-creative', name: 'Creative Projects', type: 'folder', parentId: null, createdAt: '2026-05-28T14:32:00Z', isDeleted: false, isStarred: false },
        { id: 'fol-docs', name: 'Personal Vault', type: 'folder', parentId: null, createdAt: '2026-05-29T09:12:00Z', isDeleted: false, isStarred: true },
        { id: 'fol-backups', name: 'System Backups', type: 'folder', parentId: null, createdAt: '2026-05-30T18:04:00Z', isDeleted: false, isStarred: false },
        
        // Files at Root level
        { id: 'fil-sec-proto', name: 'Aether_Security_Protocol.pdf', type: 'pdf', parentId: null, size: 4500000, createdAt: '2026-05-30T10:15:00Z', isDeleted: false, isStarred: true },
        { id: 'fil-theme-zip', name: 'Obsidian_Neon_Theme_v2.zip', type: 'zip', parentId: null, size: 28400000, createdAt: '2026-05-31T08:24:00Z', isDeleted: false, isStarred: false },
        
        // Files under 'Creative Projects'
        { id: 'fil-mock-png', name: 'Glass_Vault_Dashboard_Mockup.png', type: 'png', parentId: 'fol-creative', size: 3200000, createdAt: '2026-05-28T15:20:00Z', isDeleted: false, isStarred: true },
        { id: 'fil-teaser-mp4', name: 'Marketing_Motion_Teaser.mp4', type: 'mp4', parentId: 'fol-creative', size: 52100000, createdAt: '2026-05-28T16:45:00Z', isDeleted: false, isStarred: false },
        { id: 'fil-deck-pptx', name: 'Pitch_Deck_Sabari_SaaS.pptx', type: 'pptx', parentId: 'fol-creative', size: 14200000, createdAt: '2026-05-29T11:00:00Z', isDeleted: false, isStarred: false },
        
        // Files under 'Personal Vault'
        { id: 'fil-tax-xlsx', name: 'Tax_Assessment_Report_2025.xlsx', type: 'xlsx', parentId: 'fol-docs', size: 1250000, createdAt: '2026-05-29T10:30:00Z', isDeleted: false, isStarred: false },
        { id: 'fil-id-pdf', name: 'Encrypted_Identity_Verification.pdf', type: 'pdf', parentId: 'fol-docs', size: 3800000, createdAt: '2026-05-29T14:10:00Z', isDeleted: false, isStarred: false },
        
        // Files under 'System Backups'
        { id: 'fil-config-json', name: 'cluster-config.json', type: 'json', parentId: 'fol-backups', size: 180000, createdAt: '2026-05-30T18:10:00Z', isDeleted: false, isStarred: false },
        
        // Deleted File (for Trash testing)
        { id: 'fil-old-doc', name: 'outdated-roadmap.txt', type: 'txt', parentId: null, size: 34000, createdAt: '2026-05-20T08:00:00Z', isDeleted: true, isStarred: false, deletedAt: '2026-05-31T12:00:00Z' }
    ];

    // Load state from local storage or set defaults
    function initDatabase() {
        const localData = localStorage.getItem('sabari_vfs');
        if (localData) {
            try {
                vfs = JSON.parse(localData);
            } catch (e) {
                console.error("VFS corrupt. Restoring default storage registry.");
                vfs = [...DEFAULT_VFS];
                saveToLocalStorage();
            }
        } else {
            vfs = [...DEFAULT_VFS];
            saveToLocalStorage();
        }
        
        // Restore view preference
        const savedView = localStorage.getItem('sabari_view_pref');
        if (savedView) {
            currentView = savedView;
        }
        updateViewToggleButtons();
    }

    function saveToLocalStorage() {
        localStorage.setItem('sabari_vfs', JSON.stringify(vfs));
    }

    // ---------------------------------------------------------
    // 2. DOM Selectors
    // ---------------------------------------------------------
    const dragDropArea = document.getElementById('dragDropArea');
    const dropOverlay = document.getElementById('dropOverlay');
    const folderGrid = document.getElementById('folderGrid');
    const fileGrid = document.getElementById('fileGrid');
    const fileTableBody = document.getElementById('fileTableBody');
    const browserGridContainer = document.getElementById('browserGridContainer');
    const browserListContainer = document.getElementById('browserListContainer');
    const folderGroup = document.getElementById('folderGroup');
    const fileGroup = document.getElementById('fileGroup');
    const emptyState = document.getElementById('emptyState');
    const breadcrumbTrail = document.getElementById('breadcrumbTrail');
    const browserTitle = document.getElementById('browserTitle');
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearch');
    
    // Sidebar Metrics Selectors
    const storagePercentText = document.getElementById('storagePercentText');
    const storageBarFill = document.getElementById('storageBarFill');
    const storageUsedText = document.getElementById('storageUsedText');
    
    // Category Details Selectors
    const catCards = document.querySelectorAll('.category-card');
    const imagesCountText = document.getElementById('imagesCountText');
    const imagesSizeText = document.getElementById('imagesSizeText');
    const docsCountText = document.getElementById('docsCountText');
    const docsSizeText = document.getElementById('docsSizeText');
    const mediaCountText = document.getElementById('mediaCountText');
    const mediaSizeText = document.getElementById('mediaSizeText');
    const othersCountText = document.getElementById('othersCountText');
    const othersSizeText = document.getElementById('othersSizeText');

    // Modals & Forms Selectors
    const addFolderBtn = document.getElementById('addFolderBtn');
    const newFolderModal = document.getElementById('newFolderModal');
    const closeFolderModal = document.getElementById('closeFolderModal');
    const cancelFolderModal = document.getElementById('cancelFolderModal');
    const newFolderForm = document.getElementById('newFolderForm');
    const folderNameInput = document.getElementById('folderNameInput');
    
    const fileUploadInput = document.getElementById('fileUploadInput');
    
    const uploadProgressModal = document.getElementById('uploadProgressModal');
    const uploadFileName = document.getElementById('uploadFileName');
    const uploadFileSize = document.getElementById('uploadFileSize');
    const uploadBarFill = document.getElementById('uploadBarFill');
    const uploadPercentText = document.getElementById('uploadPercentText');
    const uploadStatusText = document.getElementById('uploadStatusText');

    const toastNotification = document.getElementById('toastNotification');
    const toastIcon = document.getElementById('toastIcon');
    const toastMessage = document.getElementById('toastMessage');

    const viewGridBtn = document.getElementById('viewGridBtn');
    const viewListBtn = document.getElementById('viewListBtn');
    
    // Filters and Empty Trash Selectors
    const emptyTrashBtn = document.getElementById('emptyTrashBtn');
    const activeFiltersRow = document.getElementById('activeFiltersRow');
    const filterPillsContainer = document.getElementById('filterPillsContainer');
    const clearAllFiltersBtn = document.getElementById('clearAllFiltersBtn');

    // Navigation Items
    const navItems = document.querySelectorAll('.nav-item');

    // ---------------------------------------------------------
    // 3. Helper Logic Functions
    // ---------------------------------------------------------
    
    // Resolve file type strings to categories
    function getFileCategory(type) {
        if (!type) return 'others';
        const ext = type.toLowerCase();
        if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'images';
        if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'json', 'md'].includes(ext)) return 'documents';
        if (['mp4', 'mkv', 'avi', 'mov', 'mp3', 'wav', 'ogg'].includes(ext)) return 'media';
        return 'others';
    }

    // Convert Bytes to formatted readable size
    function formatBytes(bytes, decimals = 1) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    // Generate unique ID values
    function generateUUID() {
        return 'sabari-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now().toString(36);
    }

    // Dynamic path trace for breadcrumbs
    function getFolderPath(folderId) {
        const path = [];
        let currentId = folderId;
        while (currentId !== null) {
            const folder = vfs.find(item => item.id === currentId && item.type === 'folder' && !item.isDeleted);
            if (folder) {
                path.unshift(folder);
                currentId = folder.parentId;
            } else {
                break;
            }
        }
        return path;
    }

    // Push customizable popups to view screen
    function showToast(message, isSuccess = true) {
        toastMessage.textContent = message;
        if (isSuccess) {
            toastIcon.className = 'toast-icon success-icon';
            toastIcon.setAttribute('data-lucide', 'check-circle');
        } else {
            toastIcon.className = 'toast-icon';
            toastIcon.setAttribute('data-lucide', 'alert-triangle');
            toastIcon.style.color = 'var(--color-magenta)';
        }
        lucide.createIcons();
        
        toastNotification.classList.add('active');
        setTimeout(() => {
            toastNotification.classList.remove('active');
        }, 3500);
    }

    // Toggle view grids based on preferences
    function updateViewToggleButtons() {
        if (currentView === 'grid') {
            viewGridBtn.classList.add('active');
            viewListBtn.classList.remove('active');
            browserGridContainer.style.display = 'flex';
            browserListContainer.style.display = 'none';
        } else {
            viewGridBtn.classList.remove('active');
            viewListBtn.classList.add('active');
            browserGridContainer.style.display = 'none';
            browserListContainer.style.display = 'block';
        }
    }

    // Calculate dynamic directory details recursively
    function computeMetrics() {
        let totalSize = 0;
        
        const catStats = {
            images: { count: 0, size: 0 },
            documents: { count: 0, size: 0 },
            media: { count: 0, size: 0 },
            others: { count: 0, size: 0 }
        };

        vfs.forEach(item => {
            if (item.type !== 'folder' && !item.isDeleted) {
                totalSize += item.size;
                const cat = getFileCategory(item.type);
                catStats[cat].count++;
                catStats[cat].size += item.size;
            }
        });

        // Set Storage indicators for UNLIMITED storage
        storagePercentText.textContent = "∞";
        storageBarFill.style.width = "100%";
        storageBarFill.style.background = 'var(--grad-cyan-blue)';
        storageBarFill.style.boxShadow = '0 0 15px rgba(0, 242, 254, 0.8)';
        storagePercentText.style.color = 'var(--color-cyan)';
        
        storageUsedText.textContent = formatBytes(totalSize);

        // Populate Category panels
        imagesCountText.textContent = `${catStats.images.count} ${catStats.images.count === 1 ? 'file' : 'files'}`;
        imagesSizeText.textContent = formatBytes(catStats.images.size);
        
        docsCountText.textContent = `${catStats.documents.count} ${catStats.documents.count === 1 ? 'file' : 'files'}`;
        docsSizeText.textContent = formatBytes(catStats.documents.size);

        mediaCountText.textContent = `${catStats.media.count} ${catStats.media.count === 1 ? 'file' : 'files'}`;
        mediaSizeText.textContent = formatBytes(catStats.media.size);

        othersCountText.textContent = `${catStats.others.count} ${catStats.others.count === 1 ? 'file' : 'files'}`;
        othersSizeText.textContent = formatBytes(catStats.others.size);
    }

    // ---------------------------------------------------------
    // 4. File Browser Render Engine
    // ---------------------------------------------------------
    function renderBrowser() {
        computeMetrics();
        
        // Fetch files based on filters/search
        let itemsToRender = [];
        
        if (searchQuery.trim() !== '') {
            // Global recursive search matching file/folder name
            const query = searchQuery.toLowerCase().trim();
            itemsToRender = vfs.filter(item => {
                if (item.isDeleted) return false;
                return item.name.toLowerCase().includes(query);
            });
            browserTitle.textContent = `Search results for "${searchQuery}"`;
            breadcrumbTrail.style.display = 'none'; // Hide breadcrumbs during global search
        } else {
            breadcrumbTrail.style.display = 'flex';
            
            if (currentNav === 'all') {
                // Filter items in current active directory
                itemsToRender = vfs.filter(item => item.parentId === currentFolderId && !item.isDeleted);
                
                // Set Header title
                if (currentFolderId === null) {
                    browserTitle.textContent = 'All Files';
                } else {
                    const currentFolder = vfs.find(f => f.id === currentFolderId);
                    browserTitle.textContent = currentFolder ? currentFolder.name : 'All Files';
                }
            } else if (currentNav === 'recents') {
                // Filter all files ordered by creation date, exclude folders
                itemsToRender = vfs
                    .filter(item => item.type !== 'folder' && !item.isDeleted)
                    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                    .slice(0, 15); // Show top 15 items
                browserTitle.textContent = 'Recents (15 latest)';
            } else if (currentNav === 'favorites') {
                // Filter items flagged as starred
                itemsToRender = vfs.filter(item => item.isStarred && !item.isDeleted);
                browserTitle.textContent = 'Starred Items';
            } else if (currentNav === 'trash') {
                // Filter items marked as deleted
                itemsToRender = vfs.filter(item => item.isDeleted);
                browserTitle.textContent = 'Trash Bin';
            }

            // Apply category filter shortcuts if applicable
            if (currentCategory !== null && currentNav !== 'trash') {
                itemsToRender = itemsToRender.filter(item => {
                    if (item.type === 'folder') return false;
                    return getFileCategory(item.type) === currentCategory;
                });
                browserTitle.textContent += ` > ${currentCategory.charAt(0).toUpperCase() + currentCategory.slice(1)}`;
            }
        }

        // Split into groups
        const folders = itemsToRender.filter(item => item.type === 'folder');
        const files = itemsToRender.filter(item => item.type !== 'folder');

        // Toggle Empty Trash Button visibility ("clear all" trashed items)
        if (currentNav === 'trash' && (folders.length + files.length > 0)) {
            emptyTrashBtn.style.display = 'inline-flex';
        } else {
            emptyTrashBtn.style.display = 'none';
        }

        // Toggle Active Filters UI Row (Balanced Filter dashboard)
        const hasFilters = (currentCategory !== null || searchQuery.trim() !== '');
        if (hasFilters && currentNav !== 'trash') {
            activeFiltersRow.style.display = 'flex';
            filterPillsContainer.innerHTML = '';
            
            if (currentCategory !== null) {
                const pill = document.createElement('span');
                pill.className = 'tag-badge color-purple';
                pill.style.display = 'flex';
                pill.style.alignItems = 'center';
                pill.style.gap = '6px';
                pill.style.padding = '4px 10px';
                pill.style.borderRadius = '8px';
                pill.style.fontSize = '0.74rem';
                pill.style.fontWeight = '600';
                pill.innerHTML = `
                    <span>Category: ${currentCategory.charAt(0).toUpperCase() + currentCategory.slice(1)}</span>
                    <i data-lucide="x" style="width: 12px; height: 12px; cursor: pointer; color: var(--text-secondary);" id="removeCategoryFilter"></i>
                `;
                filterPillsContainer.appendChild(pill);
            }
            
            if (searchQuery.trim() !== '') {
                const pill = document.createElement('span');
                pill.className = 'tag-badge color-blue';
                pill.style.display = 'flex';
                pill.style.alignItems = 'center';
                pill.style.gap = '6px';
                pill.style.padding = '4px 10px';
                pill.style.borderRadius = '8px';
                pill.style.fontSize = '0.74rem';
                pill.style.fontWeight = '600';
                pill.innerHTML = `
                    <span>Search: "${searchQuery}"</span>
                    <i data-lucide="x" style="width: 12px; height: 12px; cursor: pointer; color: var(--text-secondary);" id="removeSearchFilter"></i>
                `;
                filterPillsContainer.appendChild(pill);
            }

            // Bind individual clear triggers ("clear one")
            const removeCategoryFilter = document.getElementById('removeCategoryFilter');
            if (removeCategoryFilter) {
                removeCategoryFilter.addEventListener('click', () => {
                    currentCategory = null;
                    catCards.forEach(c => c.classList.remove('active-border'));
                    renderBrowser();
                });
            }

            const removeSearchFilter = document.getElementById('removeSearchFilter');
            if (removeSearchFilter) {
                removeSearchFilter.addEventListener('click', () => {
                    searchQuery = '';
                    searchInput.value = '';
                    clearSearchBtn.style.display = 'none';
                    renderBrowser();
                });
            }
            lucide.createIcons();
        } else {
            activeFiltersRow.style.display = 'none';
        }

        renderBreadcrumbs();

        // Check if viewport is empty
        if (itemsToRender.length === 0) {
            emptyState.style.display = 'flex';
            browserGridContainer.style.display = 'none';
            browserListContainer.style.display = 'none';
            
            // Adjust empty messages
            const emptyTitle = emptyState.querySelector('h3');
            const emptyDesc = emptyState.querySelector('p');
            
            if (searchQuery) {
                emptyTitle.textContent = "No matches found";
                emptyDesc.textContent = "Check spelling or search for alternative keywords.";
            } else if (currentNav === 'trash') {
                emptyTitle.textContent = "Trash is clean";
                emptyDesc.textContent = "Deleted items are synced here. Restoring them moves them back.";
            } else if (currentNav === 'favorites') {
                emptyTitle.textContent = "No favorites marked";
                emptyDesc.textContent = "Press stars on cards or table files to favorite vital files.";
            } else {
                emptyTitle.textContent = "This folder is empty";
                emptyDesc.textContent = "Drag & drop files here, or use the buttons above to get started.";
            }
        } else {
            emptyState.style.display = 'none';
            updateViewToggleButtons();
            
            if (currentView === 'grid') {
                renderGridView(folders, files);
            } else {
                renderListView(folders, files);
            }
        }

        // Initialize Lucide symbols dynamic injection
        lucide.createIcons();
    }

    // Grid Renderer
    function renderGridView(folders, files) {
        // Folders Section
        if (folders.length > 0) {
            folderGroup.style.display = 'block';
            folderGrid.innerHTML = folders.map(f => {
                const isTrash = currentNav === 'trash';
                const fileCount = vfs.filter(item => item.parentId === f.id && !item.isDeleted).length;
                
                return `
                    <div class="folder-card glass-panel" data-id="${f.id}">
                        <div class="folder-inner">
                            <i data-lucide="folder" class="folder-icon-glow"></i>
                            <div class="folder-details">
                                <span class="folder-name">${escapeHTML(f.name)}</span>
                                <span class="folder-meta">${fileCount} ${fileCount === 1 ? 'item' : 'items'}</span>
                            </div>
                            <div class="folder-actions">
                                ${isTrash ? `
                                    <button class="delete-btn restore-item-btn" title="Restore" data-id="${f.id}">
                                        <i data-lucide="rotate-ccw" style="color: var(--color-green);"></i>
                                    </button>
                                    <button class="delete-btn perm-delete-btn" title="Delete Permanently" data-id="${f.id}">
                                        <i data-lucide="x-circle"></i>
                                    </button>
                                ` : `
                                    <button class="delete-btn star-toggle-btn" title="Favorite" data-id="${f.id}">
                                        <i data-lucide="star" class="${f.isStarred ? 'star-filled' : ''}" style="${f.isStarred ? 'fill: #eab308; color: #eab308;' : ''}"></i>
                                    </button>
                                    <button class="delete-btn delete-item-btn" title="Move to Trash" data-id="${f.id}">
                                        <i data-lucide="trash-2"></i>
                                    </button>
                                `}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            folderGroup.style.display = 'none';
        }

        // Files Section
        if (files.length > 0) {
            fileGroup.style.display = 'block';
            fileGrid.innerHTML = files.map(f => {
                const isTrash = currentNav === 'trash';
                const cat = getFileCategory(f.type);
                let lucIcon = 'file';
                let iconClass = 'file-icon-other';

                if (cat === 'images') { lucIcon = 'image'; iconClass = 'file-icon-img'; }
                else if (cat === 'documents') { lucIcon = 'file-text'; iconClass = 'file-icon-doc'; }
                else if (cat === 'media') { lucIcon = 'video'; iconClass = 'file-icon-media'; }
                else if (f.type === 'zip' || f.type === 'rar') { lucIcon = 'file-archive'; iconClass = 'file-icon-zip'; }

                return `
                    <div class="file-card glass-panel" data-id="${f.id}">
                        <div class="file-card-content">
                            <div class="file-card-header">
                                <div class="file-card-icon ${iconClass}">
                                    <i data-lucide="${lucIcon}"></i>
                                </div>
                                <div class="file-card-actions">
                                    ${isTrash ? `
                                        <button class="delete-btn restore-item-btn" title="Restore" data-id="${f.id}">
                                            <i data-lucide="rotate-ccw" style="color: var(--color-green);"></i>
                                        </button>
                                        <button class="delete-btn perm-delete-btn" title="Delete Permanently" data-id="${f.id}">
                                            <i data-lucide="x-circle"></i>
                                        </button>
                                    ` : `
                                        <button class="delete-btn star-toggle-btn" title="Favorite" data-id="${f.id}">
                                            <i data-lucide="star" class="${f.isStarred ? 'star-filled' : ''}" style="${f.isStarred ? 'fill: #eab308; color: #eab308;' : ''}"></i>
                                        </button>
                                        <button class="delete-btn delete-item-btn" title="Move to Trash" data-id="${f.id}">
                                            <i data-lucide="trash-2"></i>
                                        </button>
                                    `}
                                </div>
                            </div>
                            <div class="file-card-body">
                                <span class="file-card-name" title="${escapeHTML(f.name)}">${escapeHTML(f.name)}</span>
                                <div class="file-card-meta">
                                    <span>${formatBytes(f.size)}</span>
                                    <span>${new Date(f.createdAt).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            fileGroup.style.display = 'none';
        }

        // Attach double click to entering folders
        document.querySelectorAll('.folder-card').forEach(card => {
            card.addEventListener('dblclick', () => {
                const folderId = card.getAttribute('data-id');
                navigateToFolder(folderId);
            });
            // Single tap listener (useful for mobile responsive screens)
            card.addEventListener('click', (e) => {
                // If clicked clean elements without hitting buttons
                if (!e.target.closest('.delete-btn')) {
                    const folderId = card.getAttribute('data-id');
                    if (window.innerWidth <= 768) {
                        navigateToFolder(folderId);
                    }
                }
            });
        });

        // Click file cards to open preview modal
        document.querySelectorAll('.file-card').forEach(card => {
            card.addEventListener('click', (e) => {
                if (!e.target.closest('.delete-btn')) {
                    const fileId = card.getAttribute('data-id');
                    openFilePreview(fileId);
                }
            });
        });

        attachItemControlListeners();
    }

    // List Renderer
    function renderListView(folders, files) {
        const allItems = [...folders, ...files];
        const isTrash = currentNav === 'trash';

        fileTableBody.innerHTML = allItems.map(item => {
            const isFolder = item.type === 'folder';
            const cat = isFolder ? 'folder' : getFileCategory(item.type);
            
            let lucIcon = 'file';
            let iconClass = 'file-icon-other';

            if (isFolder) { lucIcon = 'folder'; iconClass = 'folder-icon-glow'; }
            else if (cat === 'images') { lucIcon = 'image'; iconClass = 'file-icon-img'; }
            else if (cat === 'documents') { lucIcon = 'file-text'; iconClass = 'file-icon-doc'; }
            else if (cat === 'media') { lucIcon = 'video'; iconClass = 'file-icon-media'; }
            else if (item.type === 'zip' || item.type === 'rar') { lucIcon = 'file-archive'; iconClass = 'file-icon-zip'; }

            const sizeText = isFolder ? '--' : formatBytes(item.size);
            const dateFormatted = new Date(item.createdAt).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });

            // Badges
            let badgeClass = 'tag-badge';
            if (isFolder) badgeClass += ' color-blue';
            else if (cat === 'images') badgeClass += ' color-blue';
            else if (cat === 'documents') badgeClass += ' color-purple';
            else if (cat === 'media') badgeClass += ' color-orange';
            else badgeClass += ' color-green';

            return `
                <tr class="table-row" data-id="${item.id}" data-type="${item.type}">
                    <td>
                        <div class="table-item-name">
                            <div class="table-icon ${iconClass}">
                                <i data-lucide="${lucIcon}"></i>
                            </div>
                            <span class="table-name-text" title="${escapeHTML(item.name)}">${escapeHTML(item.name)}</span>
                        </div>
                    </td>
                    <td>${sizeText}</td>
                    <td><span class="${badgeClass}">${isFolder ? 'Folder' : item.type.toUpperCase()}</span></td>
                    <td>${dateFormatted}</td>
                    <td>
                        <div style="display: flex; gap: 8px; justify-content: flex-end;">
                            ${isTrash ? `
                                <button class="delete-btn restore-item-btn" title="Restore" data-id="${item.id}">
                                    <i data-lucide="rotate-ccw" style="color: var(--color-green);"></i>
                                </button>
                                <button class="delete-btn perm-delete-btn" title="Delete Permanently" data-id="${item.id}">
                                    <i data-lucide="x-circle"></i>
                                </button>
                            ` : `
                                <button class="delete-btn star-toggle-btn" title="Favorite" data-id="${item.id}">
                                    <i data-lucide="star" class="${item.isStarred ? 'star-filled' : ''}" style="${item.isStarred ? 'fill: #eab308; color: #eab308;' : ''}"></i>
                                </button>
                                <button class="delete-btn delete-item-btn" title="Move to Trash" data-id="${item.id}">
                                    <i data-lucide="trash-2"></i>
                                </button>
                            `}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        // List table clicks for files and folders
        document.querySelectorAll('.table-row').forEach(row => {
            row.addEventListener('dblclick', () => {
                const type = row.getAttribute('data-type');
                const itemId = row.getAttribute('data-id');
                if (type === 'folder') {
                    navigateToFolder(itemId);
                }
            });
            row.addEventListener('click', (e) => {
                if (!e.target.closest('.delete-btn')) {
                    const type = row.getAttribute('data-type');
                    const itemId = row.getAttribute('data-id');
                    if (type === 'folder') {
                        if (window.innerWidth <= 768) {
                            navigateToFolder(itemId);
                        }
                    } else {
                        openFilePreview(itemId);
                    }
                }
            });
        });

        attachItemControlListeners();
    }

    // Breadcrumb Trail Rendering
    function renderBreadcrumbs() {
        const path = getFolderPath(currentFolderId);
        
        let html = `
            <div class="breadcrumb-item ${currentFolderId === null ? 'active' : ''}" data-id="root">
                <span>Vault Root</span>
            </div>
        `;

        path.forEach((folder, idx) => {
            const isLast = idx === path.length - 1;
            html += `
                <span class="breadcrumb-separator">/</span>
                <div class="breadcrumb-item ${isLast ? 'active' : ''}" data-id="${folder.id}">
                    <span>${escapeHTML(folder.name)}</span>
                </div>
            `;
        });

        breadcrumbTrail.innerHTML = html;

        // Click breadcrumb to jump directories
        breadcrumbTrail.querySelectorAll('.breadcrumb-item').forEach(item => {
            item.addEventListener('click', () => {
                const id = item.getAttribute('data-id');
                if (id === 'root') {
                    navigateToFolder(null);
                } else {
                    navigateToFolder(id);
                }
            });
        });
    }

    // ---------------------------------------------------------
    // 5. Actions & Navigation Events
    // ---------------------------------------------------------
    function navigateToFolder(folderId) {
        currentFolderId = folderId;
        searchQuery = '';
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        renderBrowser();
    }

    // Attach listeners to items inside lists and grids
    function attachItemControlListeners() {
        // Toggle Star State
        document.querySelectorAll('.star-toggle-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.getAttribute('data-id');
                const idx = vfs.findIndex(item => item.id === id);
                if (idx !== -1) {
                    vfs[idx].isStarred = !vfs[idx].isStarred;
                    saveToLocalStorage();
                    renderBrowser();
                    
                    const starState = vfs[idx].isStarred ? 'added to Starred' : 'removed from Starred';
                    showToast(`"${vfs[idx].name}" ${starState}`);
                }
            });
        });

        // Delete (Send to Trash)
        document.querySelectorAll('.delete-item-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.getAttribute('data-id');
                moveItemToTrash(id);
            });
        });

        // Restore from Trash
        document.querySelectorAll('.restore-item-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.getAttribute('data-id');
                restoreItemFromTrash(id);
            });
        });

        // Delete Permanently
        document.querySelectorAll('.perm-delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.getAttribute('data-id');
                deleteItemPermanently(id);
            });
        });
    }

    // Move to Trash cycle
    function moveItemToTrash(id) {
        const idx = vfs.findIndex(item => item.id === id);
        if (idx !== -1) {
            vfs[idx].isDeleted = true;
            vfs[idx].deletedAt = new Date().toISOString();
            
            // If deleting a folder, also recursively trash all child folders and files nested within it
            if (vfs[idx].type === 'folder') {
                recursiveTrash(id);
            }
            
            saveToLocalStorage();
            renderBrowser();
            showToast(`Moved "${vfs[idx].name}" to Trash Bin`);
        }
    }

    function recursiveTrash(parentId) {
        vfs.forEach((item, i) => {
            if (item.parentId === parentId && !item.isDeleted) {
                vfs[i].isDeleted = true;
                vfs[i].deletedAt = new Date().toISOString();
                vfs[i].cascadedDelete = parentId; // Tag to know it was trashed by parent folder
                if (item.type === 'folder') {
                    recursiveTrash(item.id);
                }
            }
        });
    }

    // Restore from Trash cycle
    function restoreItemFromTrash(id) {
        const idx = vfs.findIndex(item => item.id === id);
        if (idx !== -1) {
            vfs[idx].isDeleted = false;
            delete vfs[idx].deletedAt;
            
            // If restoring folder, also restore sub-elements tagged with cascadedDelete
            if (vfs[idx].type === 'folder') {
                recursiveRestore(id);
            }
            
            saveToLocalStorage();
            renderBrowser();
            showToast(`Restored "${vfs[idx].name}" to dashboard`);
        }
    }

    function recursiveRestore(parentId) {
        vfs.forEach((item, i) => {
            if (item.parentId === parentId && item.isDeleted && item.cascadedDelete === parentId) {
                vfs[i].isDeleted = false;
                delete vfs[i].deletedAt;
                delete vfs[i].cascadedDelete;
                if (item.type === 'folder') {
                    recursiveRestore(item.id);
                }
            }
        });
    }

    // Permanent Deletion
    function deleteItemPermanently(id) {
        const item = vfs.find(f => f.id === id);
        if (!item) return;

        const confirmation = confirm(`Are you sure you want to permanently delete "${item.name}"? This action is irreversible.`);
        if (!confirmation) return;

        if (item.type === 'folder') {
            recursivePermanentDelete(id);
        }
        
        vfs = vfs.filter(f => f.id !== id);
        saveToLocalStorage();
        renderBrowser();
        showToast(`Permanently deleted "${item.name}"`, false);
    }

    function recursivePermanentDelete(parentId) {
        const children = vfs.filter(item => item.parentId === parentId);
        children.forEach(c => {
            if (c.type === 'folder') {
                recursivePermanentDelete(c.id);
            }
        });
        vfs = vfs.filter(item => item.parentId !== parentId);
    }

    // Sidebar navigation clicks
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            
            currentNav = item.getAttribute('data-nav');
            currentCategory = null; // Clear shortcuts filters
            
            // Deselect category cards
            catCards.forEach(c => c.classList.remove('active-border'));
            
            // Clear search
            searchQuery = '';
            searchInput.value = '';
            clearSearchBtn.style.display = 'none';

            renderBrowser();
        });
    });

    // Category Shortcuts clicks
    catCards.forEach(card => {
        card.addEventListener('click', () => {
            const cat = card.getAttribute('data-category');
            
            if (currentCategory === cat) {
                // Clicking active card clears filter
                currentCategory = null;
                card.classList.remove('active-border');
            } else {
                currentCategory = cat;
                catCards.forEach(c => c.classList.remove('active-border'));
                card.classList.add('active-border');
            }
            
            // Force nav back to All Files during shortcut clicks to view matches
            if (currentNav === 'trash') {
                currentNav = 'all';
                navItems.forEach(i => {
                    if (i.getAttribute('data-nav') === 'all') i.classList.add('active');
                    else i.classList.remove('active');
                });
            }

            renderBrowser();
        });
    });

    // Search events
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        if (searchQuery.trim() !== '') {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        renderBrowser();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchQuery = '';
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        renderBrowser();
    });

    // View toggle clicks
    viewGridBtn.addEventListener('click', () => {
        currentView = 'grid';
        localStorage.setItem('sabari_view_pref', 'grid');
        updateViewToggleButtons();
        renderBrowser();
    });

    viewListBtn.addEventListener('click', () => {
        currentView = 'list';
        localStorage.setItem('sabari_view_pref', 'list');
        updateViewToggleButtons();
        renderBrowser();
    });

    // ---------------------------------------------------------
    // 6. Folder Modal Management
    // ---------------------------------------------------------
    addFolderBtn.addEventListener('click', () => {
        // Prevent folders inside Trash bin
        if (currentNav === 'trash') {
            showToast("Cannot create folders in the Trash Bin.", false);
            return;
        }
        newFolderModal.classList.add('active');
        folderNameInput.value = '';
        folderNameInput.focus();
    });

    function closeNewFolderModal() {
        newFolderModal.classList.remove('active');
    }

    closeFolderModal.addEventListener('click', closeNewFolderModal);
    cancelFolderModal.addEventListener('click', closeNewFolderModal);
    
    // Close modal by clicking backdrop overlay
    newFolderModal.addEventListener('click', (e) => {
        if (e.target === newFolderModal) closeNewFolderModal();
    });

    // Create folder submit handler
    newFolderForm.addEventListener('submit', () => {
        const name = folderNameInput.value.trim();
        if (!name) return;

        // Check duplicate name inside current active subfolder
        const hasDuplicate = vfs.some(item => 
            item.parentId === currentFolderId && 
            item.type === 'folder' && 
            item.name.toLowerCase() === name.toLowerCase() && 
            !item.isDeleted
        );

        if (hasDuplicate) {
            showToast(`A folder named "${name}" already exists.`, false);
            return;
        }

        const newFolder = {
            id: generateUUID(),
            name: name,
            type: 'folder',
            parentId: currentFolderId,
            createdAt: new Date().toISOString(),
            isDeleted: false,
            isStarred: false
        };

        vfs.push(newFolder);
        saveToLocalStorage();
        closeNewFolderModal();
        renderBrowser();
        showToast(`Folder "${name}" created successfully`);
    });

    // ---------------------------------------------------------
    // 7. High Fidelity File Upload Simulator
    // ---------------------------------------------------------
    fileUploadInput.addEventListener('change', (e) => {
        if (currentNav === 'trash') {
            showToast("Cannot upload files into the Trash Bin.", false);
            fileUploadInput.value = '';
            return;
        }
        const files = Array.from(e.target.files);
        if (files.length > 0) {
            uploadFilesQueue(files);
        }
        fileUploadInput.value = ''; // Reset input element
    });

    // Drag-and-drop listener functions
    ['dragenter', 'dragover'].forEach(eventName => {
        dragDropArea.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (currentNav !== 'trash') {
                dropOverlay.classList.add('active');
            }
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dragDropArea.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropOverlay.classList.remove('active');
        }, false);
    });

    dragDropArea.addEventListener('drop', (e) => {
        if (currentNav === 'trash') {
            showToast("Cannot upload files to the Trash Bin.", false);
            return;
        }
        const dt = e.dataTransfer;
        const files = Array.from(dt.files);
        if (files.length > 0) {
            uploadFilesQueue(files);
        }
    }, false);

    // Helper to read image files as Data URLs for real high fidelity previews
    function readFileAsDataURL(file) {
        return new Promise((resolve) => {
            const cat = getFileCategory(file.name.split('.').pop());
            if (cat === 'images') {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(file);
            } else {
                resolve(null);
            }
        });
    }

    // Sequential multi-file upload simulator
    async function uploadFilesQueue(files) {
        for (const file of files) {
            await simulateSecureUpload(file);
        }
    }

    function simulateSecureUpload(file) {
        return new Promise(async (resolve) => {
            // Read image visual if image
            const dataUrl = await readFileAsDataURL(file);

            uploadProgressModal.classList.add('active');
            uploadFileName.textContent = file.name;
            uploadFileSize.textContent = formatBytes(file.size);
            
            let progress = 0;
            uploadBarFill.style.width = '0%';
            uploadPercentText.textContent = '0%';
            uploadStatusText.textContent = 'Opening secure SSL connection...';

            const interval = setInterval(() => {
                // Organic progress steps
                progress += Math.floor(Math.random() * 8) + 2;
                if (progress > 100) progress = 100;

                uploadBarFill.style.width = `${progress}%`;
                uploadPercentText.textContent = `${progress}%`;

                // Aesthetic status label cycle
                if (progress < 25) {
                    uploadStatusText.textContent = 'Encrypting client packets...';
                } else if (progress < 50) {
                    uploadStatusText.textContent = 'Transmitting to Sabari Core...';
                } else if (progress < 75) {
                    uploadStatusText.textContent = 'Performing SHA-256 validation...';
                } else if (progress < 95) {
                    uploadStatusText.textContent = 'Indexing database registries...';
                } else {
                    uploadStatusText.textContent = 'Vault sync complete!';
                }

                if (progress === 100) {
                    clearInterval(interval);
                    setTimeout(() => {
                        // Create item in VFS
                        const ext = file.name.split('.').pop();
                        const newFile = {
                            id: generateUUID(),
                            name: file.name,
                            type: ext || 'bin',
                            parentId: currentFolderId,
                            size: file.size || 204800, // Fallback if size unavailable
                            createdAt: new Date().toISOString(),
                            isDeleted: false,
                            isStarred: false,
                            dataUrl: dataUrl // Add visual data URL for local storage persistence
                        };

                        vfs.push(newFile);
                        saveToLocalStorage();
                        uploadProgressModal.classList.remove('active');
                        renderBrowser();
                        showToast(`"${file.name}" synced to vault successfully`);
                        resolve();
                    }, 500); // Hold complete state for visual verification
                }
            }, 55); // Organic time pacing
        });
    }

    // ---------------------------------------------------------
    // 8. Core Safety Escape Utility
    // ---------------------------------------------------------
    function escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }

    // ---------------------------------------------------------
    // 9. File Preview Modal Controller
    // ---------------------------------------------------------
    const filePreviewModal = document.getElementById('filePreviewModal');
    const previewFileTitle = document.getElementById('previewFileTitle');
    const previewDisplayContainer = document.getElementById('previewDisplayContainer');
    const previewFileName = document.getElementById('previewFileName');
    const previewFileSize = document.getElementById('previewFileSize');
    const previewFileType = document.getElementById('previewFileType');
    const previewFileCreated = document.getElementById('previewFileCreated');
    const previewDownloadBtn = document.getElementById('previewDownloadBtn');
    
    const closePreviewModal = document.getElementById('closePreviewModal');
    const cancelPreviewBtn = document.getElementById('closePreviewBtn');

    function openFilePreview(fileId) {
        const file = vfs.find(item => item.id === fileId);
        if (!file) return;

        previewFileTitle.textContent = `${file.name.split('.').slice(0, -1).join('.')} Preview`;
        previewFileName.textContent = file.name;
        previewFileSize.textContent = formatBytes(file.size);
        previewFileType.textContent = file.type.toUpperCase();
        previewFileCreated.textContent = new Date(file.createdAt).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        // Set mock or real download link
        if (file.dataUrl) {
            previewDownloadBtn.href = file.dataUrl;
            previewDownloadBtn.onclick = null;
        } else {
            previewDownloadBtn.href = "#";
            previewDownloadBtn.onclick = (e) => {
                e.preventDefault();
                showToast(`Downloading "${file.name}" (AES-256 decrypted chunk stream)...`);
            };
        }

        // Render preview content based on file category
        const cat = getFileCategory(file.type);
        previewDisplayContainer.innerHTML = '';

        if (cat === 'images') {
            const img = document.createElement('img');
            img.className = 'preview-image';
            if (file.dataUrl) {
                img.src = file.dataUrl;
            } else {
                // Frosted image placeholder
                img.src = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=400&auto=format&fit=crop";
            }
            previewDisplayContainer.appendChild(img);
        } else {
            let lucIcon = 'file';
            let iconClass = 'file-icon-other';
            let desc = "Encrypted Document. Synchronized securely with Sabari Cloud Vault.";

            if (cat === 'documents') {
                lucIcon = 'file-text';
                iconClass = 'file-icon-doc';
                desc = "Secure Document Ledger. End-to-end TLS protected, ready for online view.";
            } else if (cat === 'media') {
                lucIcon = 'video';
                iconClass = 'file-icon-media';
                desc = "Media Stream Element. AES-256 encrypted payload package.";
            } else if (file.type === 'zip' || file.type === 'rar') {
                lucIcon = 'file-archive';
                iconClass = 'file-icon-zip';
                desc = "Compressed Vault Archive. Contains multiple encrypted items.";
            }

            previewDisplayContainer.innerHTML = `
                <div class="preview-generic-display">
                    <div class="table-icon ${iconClass}" style="width: 80px; height: 80px; border-radius: 20px;">
                        <i data-lucide="${lucIcon}" style="width: 40px; height: 40px;"></i>
                    </div>
                    <span>${desc}</span>
                </div>
            `;
            lucide.createIcons();
        }

        filePreviewModal.classList.add('active');
    }

    function closeFilePreview() {
        filePreviewModal.classList.remove('active');
    }

    // Modal listeners
    closePreviewModal.addEventListener('click', closeFilePreview);
    cancelPreviewBtn.addEventListener('click', closeFilePreview);
    filePreviewModal.addEventListener('click', (e) => {
        if (e.target === filePreviewModal) closeFilePreview();
    });

    // Global Keydown listener for Escape key dismissals (Premium UX boost)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeNewFolderModal();
            closeFilePreview();
        }
    });

    // Global filters reset trigger ("clear all" filters)
    clearAllFiltersBtn.addEventListener('click', () => {
        currentCategory = null;
        searchQuery = '';
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        catCards.forEach(c => c.classList.remove('active-border'));
        renderBrowser();
        showToast("All active search filters reset");
    });

    // Empty Trash Bin click handler ("clear all" deleted items)
    emptyTrashBtn.addEventListener('click', () => {
        const trashedItems = vfs.filter(item => item.isDeleted);
        if (trashedItems.length === 0) return;

        const confirmation = confirm(`Are you sure you want to permanently clear all ${trashedItems.length} items in the Trash Bin? This action is irreversible.`);
        if (confirmation) {
            vfs = vfs.filter(item => !item.isDeleted);
            saveToLocalStorage();
            renderBrowser();
            showToast("Trash Bin cleared permanently", false);
        }
    });

    // Initialize application runtime
    initDatabase();
    renderBrowser();
});
