// Global variable to track images to be removed
let imagesToRemove = [];

// State Management
let currentUser = null;
let memories = [];
let currentEditingEntryId = null;
let currentMemoryDate = null;

// Love Quotes for Home Page
const loveQuotes = [
    "Ithu namakkey namakkaga...",
    "Every love story is beautiful, but ours is my favorite.",
    "You are my today and all of my tomorrows.",
    "In you, I've found the love of my life and my closest friend.",
    "Together is my favorite place to be.",
    "You are my sunshine on a cloudy day.",
    "Love is not about how many days, but how much love you share in those days.",
    "You make my heart smile.",
    "Forever is a long time, but I wouldn't mind spending it by your side.",
    "With you, I am home.",
    "You are the best thing that's ever been mine.",
    "I love you more than I have words to say.",
    "You are my everything and I love you more than I can say.",
    "Time will tell how much I love you."
];

// DOM Elements
const menuBtn = document.getElementById('menuBtn');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');
const navLinks = document.querySelectorAll('.nav-link:not(#logoutBtn)');
const logoutBtn = document.getElementById('logoutBtn');

// Pages
const signupPage = document.getElementById('signupPage');
const loginPage = document.getElementById('loginPage');
const homePage = document.getElementById('homePage');
const diaryPage = document.getElementById('diaryPage');
const profilePage = document.getElementById('profilePage');

// Forms
const signupForm = document.getElementById('signupForm');
const loginForm = document.getElementById('loginForm');
const memoryForm = document.getElementById('memoryForm');
const editProfileForm = document.getElementById('editProfileForm');
const profilePicForm = document.getElementById('profilePicForm');

// Modals
const memoryModal = document.getElementById('memoryModal');
const viewMemoryModal = document.getElementById('viewMemoryModal');
const editProfileModal = document.getElementById('editProfileModal');
const profilePicModal = document.getElementById('profilePicModal');
const imageViewerModal = document.getElementById('imageViewerModal');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

function initializeApp() {
    // Check if user is logged in
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        showMainApp();
        loadMemories();
    } else {
        showPage('signup');
    }

    setupEventListeners();
}

function setupEventListeners() {
    // Menu and Sidebar
    menuBtn.addEventListener('click', toggleSidebar);
    overlay.addEventListener('click', closeSidebar);

    // Navigation
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            navigateTo(page);
            closeSidebar();
        });
    });

    logoutBtn.addEventListener('click', logout);

    // Auth
    document.getElementById('goToLogin').addEventListener('click', (e) => {
        e.preventDefault();
        showPage('login');
    });

    document.getElementById('goToSignup').addEventListener('click', (e) => {
        e.preventDefault();
        showPage('signup');
    });

    signupForm.addEventListener('submit', handleSignup);
    loginForm.addEventListener('submit', handleLogin);

    // Diary
    document.getElementById('createMemoryBtn').addEventListener('click', openCreateMemory);
    document.getElementById('closeMemoryModal').addEventListener('click', closeMemoryModal);
    document.getElementById('cancelMemoryBtn').addEventListener('click', closeMemoryModal);
    memoryForm.addEventListener('submit', handleMemorySubmit);

    document.getElementById('memoryImages').addEventListener('change', handleImagePreview);

    // View Memory Modal
    document.getElementById('closeViewMemoryModal').addEventListener('click', closeViewMemoryModal);
    document.getElementById('closeViewBtn').addEventListener('click', closeViewMemoryModal);
    document.getElementById('addEntryBtn').addEventListener('click', handleAddEntry);

    // Profile
    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const field = e.target.dataset.edit;
            openEditProfile(field);
        });
    });

    document.getElementById('changeProfilePicBtn').addEventListener('click', () => {
        profilePicModal.classList.add('active');
    });

    document.getElementById('closeEditProfileModal').addEventListener('click', closeEditProfileModal);
    document.getElementById('cancelEditBtn').addEventListener('click', closeEditProfileModal);
    editProfileForm.addEventListener('submit', handleProfileUpdate);

    document.getElementById('closeProfilePicModal').addEventListener('click', closeProfilePicModal);
    document.getElementById('cancelProfilePicBtn').addEventListener('click', closeProfilePicModal);
    profilePicForm.addEventListener('submit', handleProfilePicUpload);

    document.getElementById('profilePicInput').addEventListener('change', handleProfilePicPreview);

    // Image Viewer
    document.getElementById('closeImageViewer').addEventListener('click', closeImageViewer);
}

// Sidebar Functions
function toggleSidebar() {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
}

function closeSidebar() {
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
}

// Navigation
function showPage(pageName) {
    document.querySelectorAll('.page-container').forEach(page => {
        page.classList.remove('active');
    });

    const pageMap = {
        'signup': signupPage,
        'login': loginPage,
        'home': homePage,
        'diary': diaryPage,
        'profile': profilePage
    };

    if (pageMap[pageName]) {
        pageMap[pageName].classList.add('active');
    }

    // Update active nav link
    navLinks.forEach(link => {
        if (link.dataset.page === pageName) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
}

function navigateTo(page) {
    showPage(page);
    
    if (page === 'home') {
        displayWelcomeMessage();
        typeQuote();
    } else if (page === 'diary') {
        loadMemories();
    } else if (page === 'profile') {
        loadProfile();
    }
}

function showMainApp() {
    menuBtn.classList.add('show');
    navigateTo('home');
}

// Auth Functions
async function handleSignup(e) {
    e.preventDefault();

    const formData = {
        coupleName: document.getElementById('coupleName').value,
        username1: document.getElementById('username1').value,
        email1: document.getElementById('email1').value,
        password1: document.getElementById('password1').value,
        username2: document.getElementById('username2').value,
        email2: document.getElementById('email2').value,
        password2: document.getElementById('password2').value
    };

    try {
        const response = await fetch('/api/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });

        const data = await response.json();

        if (response.ok) {
            alert('Account created successfully! Please login.');
            signupForm.reset();
            showPage('login');
        } else {
            alert(data.error || 'Signup failed');
        }
    } catch (error) {
        alert('Error creating account. Please check your connection.');
        console.error('Signup error:', error);
    }
}

async function handleLogin(e) {
    e.preventDefault();

    const formData = {
        identifier: document.getElementById('loginIdentifier').value,
        password: document.getElementById('loginPassword').value
    };

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });

        const data = await response.json();

        if (response.ok) {
            currentUser = data.user;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            loginForm.reset();
            showMainApp();
            loadMemories();
        } else {
            alert(data.error || 'Login failed');
        }
    } catch (error) {
        alert('Error logging in. Please check your connection.');
        console.error('Login error:', error);
    }
}

function logout() {
    if (confirm('Are you sure you want to logout?')) {
        currentUser = null;
        memories = [];
        localStorage.removeItem('currentUser');
        menuBtn.classList.remove('show');
        closeSidebar();
        showPage('login');
    }
}

// Home Page Functions
function displayWelcomeMessage() {
    if (currentUser) {
        document.getElementById('welcomeUser').textContent = currentUser.username;
    }
}

function typeQuote() {
    const quoteElement = document.getElementById('typedQuote');
    const randomQuote = loveQuotes[Math.floor(Math.random() * loveQuotes.length)];
    let index = 0;

    quoteElement.textContent = '';

    function type() {
        if (index < randomQuote.length) {
            quoteElement.textContent += randomQuote.charAt(index);
            index++;
            setTimeout(type, 50);
        }
    }

    type();
}

// Memory Functions
async function loadMemories() {
    if (!currentUser) {
        console.error('No current user found');
        return;
    }

    console.log(`Loading memories for couple ${currentUser.coupleId}`);
    
    try {
        const response = await fetch(`/api/memories/${currentUser.coupleId}`);
        console.log('Response status:', response.status);
        
        const data = await response.json();
        console.log('Received data:', data);

        if (response.ok) {
            memories = data;
            console.log(`Loaded ${memories.length} memories`);
            displayMemories();
        } else {
            console.error('Error loading memories:', data.error);
            alert('Error loading memories: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Error loading memories:', error);
        alert('Error loading memories. Please check your connection.');
    }
}

function displayMemories() {
    const container = document.getElementById('memoriesContainer');
    
    if (memories.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>No Memories Yet</h3>
                <p>Start creating beautiful memories together!</p>
            </div>
        `;
        return;
    }

    container.innerHTML = memories.map(memory => {
        const authors = memory.entries && memory.entries.length > 0 
            ? memory.entries.map(e => e.username).filter(Boolean)
            : [];
        const uniqueAuthors = [...new Set(authors)];
        const preview = memory.entries && memory.entries.length > 0 && memory.entries[0]?.content
            ? memory.entries[0].content.substring(0, 100) + '...'
            : 'No content yet...';

        return `
            <div class="memory-card" onclick="viewMemory('${memory.memory_date}')">
                <div class="memory-date">${formatDate(memory.memory_date)}</div>
                <div class="memory-preview">${preview}</div>
                <div class="memory-authors">
                    ${uniqueAuthors.map(author => `
                        <span class="author-badge">${author}</span>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
}

function openCreateMemory() {
    document.getElementById('memoryModalTitle').textContent = 'Create Memory';
    document.getElementById('memoryDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('memoryContent').value = '';
    document.getElementById('memoryImages').value = '';
    document.getElementById('imagePreview').innerHTML = '';
    currentEditingEntryId = null;
    currentMemoryDate = null;
    imagesToRemove = [];
    memoryModal.classList.add('active');
}

function closeMemoryModal() {
    memoryModal.classList.remove('active');
    memoryForm.reset();
    document.getElementById('imagePreview').innerHTML = '';
    document.getElementById('memoryDate').disabled = false;
    currentEditingEntryId = null;
    currentMemoryDate = null;
    imagesToRemove = [];
}

function handleImagePreview(e) {
    const files = e.target.files;
    const preview = document.getElementById('imagePreview');
    preview.innerHTML = '';

    Array.from(files).forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const div = document.createElement('div');
            div.className = 'preview-item';
            div.innerHTML = `
                <img src="${e.target.result}" alt="Preview ${index + 1}">
            `;
            preview.appendChild(div);
        };
        reader.readAsDataURL(file);
    });
}

async function handleMemorySubmit(e) {
    e.preventDefault();

    const formData = new FormData();
    formData.append('coupleId', currentUser.coupleId);
    formData.append('userId', currentUser.id);
    formData.append('memoryDate', document.getElementById('memoryDate').value);
    formData.append('content', document.getElementById('memoryContent').value);
    
    // Add images to remove if editing
    if (currentEditingEntryId && imagesToRemove.length > 0) {
        formData.append('removeImages', imagesToRemove.join(','));
    }

    const files = document.getElementById('memoryImages').files;
    Array.from(files).forEach(file => {
        formData.append('images', file);
    });

    try {
        let url = '/api/memories';
        let method = 'POST';

        if (currentEditingEntryId) {
            url = `/api/memories/${currentEditingEntryId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            closeMemoryModal();
            loadMemories();
            alert(currentEditingEntryId ? 'Memory updated!' : 'Memory created!');
        } else {
            alert(data.error || 'Failed to save memory');
        }
    } catch (error) {
        alert('Error saving memory');
        console.error('Error saving memory:', error);
    }
}

// View Memory Functions
function viewMemory(date) {
    const memory = memories.find(m => m.memory_date === date);
    if (!memory) return;

    document.getElementById('viewMemoryDate').textContent = formatDate(date);
    
    const content = document.getElementById('viewMemoryContent');
    
    if (!memory.entries || memory.entries.length === 0) {
        content.innerHTML = `
            <div class="memory-entry">
                <div class="entry-content">No entries yet for this memory.</div>
            </div>
        `;
    } else {
        content.innerHTML = memory.entries.map(entry => {
            const images = entry.images ? entry.images.split(',').filter(img => img) : [];
            const isOwner = entry.userId === currentUser.id;

            return `
                <div class="memory-entry">
                    <div class="entry-header">
                        <span class="entry-author">${entry.username || 'Unknown'}</span>
                        ${isOwner ? `
                            <div class="entry-actions">
                                <button class="btn-icon edit" onclick="editEntry(${entry.id}, '${date}')">✏️</button>
                                <button class="btn-icon delete" onclick="deleteEntry(${entry.id})">🗑️</button>
                            </div>
                        ` : ''}
                    </div>
                    <div class="entry-content">${entry.content || 'No content'}</div>
                    ${images.length > 0 ? `
                        <div class="entry-images">
                            ${images.map(img => `
                                <div class="entry-image" onclick="viewImage('${img}')">
                                    <img src="${img}" alt="Memory image">
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');
    }

    // Check if partner has already added entry
    const partnerEntry = memory.entries && memory.entries.find(e => e.userId !== currentUser.id);
    const myEntry = memory.entries && memory.entries.find(e => e.userId === currentUser.id);
    
    const addEntryBtn = document.getElementById('addEntryBtn');
    if (myEntry) {
        addEntryBtn.style.display = 'none';
    } else {
        addEntryBtn.style.display = 'inline-block';
        addEntryBtn.onclick = () => handleAddEntry(date);
    }

    viewMemoryModal.classList.add('active');
}

function closeViewMemoryModal() {
    viewMemoryModal.classList.remove('active');
}

function handleAddEntry(date) {
    currentMemoryDate = date || currentMemoryDate;
    document.getElementById('memoryModalTitle').textContent = 'Add Your Memory';
    document.getElementById('memoryDate').value = currentMemoryDate;
    document.getElementById('memoryDate').disabled = true;
    document.getElementById('memoryContent').value = '';
    document.getElementById('memoryImages').value = '';
    document.getElementById('imagePreview').innerHTML = '';
    currentEditingEntryId = null;
    imagesToRemove = [];
    
    closeViewMemoryModal();
    memoryModal.classList.add('active');
}

async function editEntry(entryId, date) {
    const memory = memories.find(m => m.memory_date === date);
    const entry = memory.entries.find(e => e.id === entryId);
    
    if (!entry) return;

    document.getElementById('memoryModalTitle').textContent = 'Edit Memory';
    document.getElementById('memoryDate').value = date;
    document.getElementById('memoryDate').disabled = true;
    document.getElementById('memoryContent').value = entry.content;
    document.getElementById('memoryImages').value = '';
    
    // Show existing images
    const preview = document.getElementById('imagePreview');
    preview.innerHTML = '';
    imagesToRemove = [];
    
    if (entry.images) {
        const images = entry.images.split(',').filter(img => img);
        images.forEach(img => {
            const div = document.createElement('div');
            div.className = 'preview-item';
            div.innerHTML = `
                <img src="${img}" alt="Existing image">
                <button type="button" class="preview-remove" onclick="removeExistingImage('${img}', this)">×</button>
            `;
            preview.appendChild(div);
        });
    }

    currentEditingEntryId = entryId;
    currentMemoryDate = date;
    
    closeViewMemoryModal();
    memoryModal.classList.add('active');
}

function removeExistingImage(imagePath, button) {
    // Add to images to remove array
    if (!imagesToRemove.includes(imagePath)) {
        imagesToRemove.push(imagePath);
    }
    // Remove from DOM
    button.parentElement.remove();
}

async function deleteEntry(entryId) {
    if (!confirm('Are you sure you want to delete this entry?')) return;

    try {
        const response = await fetch(`/api/memories/${entryId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (response.ok) {
            closeViewMemoryModal();
            loadMemories();
            alert('Entry deleted successfully');
        } else {
            alert(data.error || 'Failed to delete entry');
        }
    } catch (error) {
        alert('Error deleting entry. Please check your connection.');
        console.error('Delete entry error:', error);
    }
}

// Image Viewer Functions
function viewImage(imagePath) {
    const viewer = document.getElementById('viewerImage');
    const downloadBtn = document.getElementById('downloadImageBtn');
    
    viewer.src = imagePath;
    downloadBtn.href = imagePath;
    downloadBtn.download = imagePath.split('/').pop();
    
    imageViewerModal.classList.add('active');
}

function closeImageViewer() {
    imageViewerModal.classList.remove('active');
}

// Profile Functions
async function loadProfile() {
    if (!currentUser) return;

    try {
        const response = await fetch(`/api/profile/${currentUser.id}`);
        const data = await response.json();

        if (response.ok) {
            document.getElementById('profileUsername').textContent = data.username;
            document.getElementById('profileEmail').textContent = data.email;
            document.getElementById('profileCoupleName').textContent = data.coupleName;
            document.getElementById('profileUsernameDisplay').textContent = data.username;
            
            const initial = data.username.charAt(0).toUpperCase();
            document.getElementById('profileInitial').textContent = initial;
            
            if (data.profilePicture) {
                document.getElementById('profileImage').src = data.profilePicture;
                document.getElementById('profileImage').style.display = 'block';
                document.getElementById('profileInitial').style.display = 'none';
            } else {
                document.getElementById('profileImage').style.display = 'none';
                document.getElementById('profileInitial').style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error loading profile:', error);
    }
}

function openEditProfile(field) {
    const container = document.getElementById('editFieldContainer');
    const title = document.getElementById('editProfileTitle');
    
    if (field === 'username') {
        title.textContent = 'Edit Username';
        container.innerHTML = `
            <label>New Username</label>
            <input type="text" id="editFieldInput" name="username" placeholder="Enter new username" required>
        `;
    } else if (field === 'password') {
        title.textContent = 'Change Password';
        container.innerHTML = `
            <label>New Password</label>
            <input type="password" id="editFieldInput" name="password" placeholder="Enter new password" required>
        `;
    } else if (field === 'coupleName') {
        title.textContent = 'Edit Couple Name';
        container.innerHTML = `
            <label>Couple Name</label>
            <input type="text" id="editFieldInput" name="coupleName" placeholder="Enter couple name" required>
        `;
    }
    
    editProfileModal.classList.add('active');
}

function closeEditProfileModal() {
    editProfileModal.classList.remove('active');
    editProfileForm.reset();
}

async function handleProfileUpdate(e) {
    e.preventDefault();

    const input = document.getElementById('editFieldInput');
    const fieldName = input.name;
    const fieldValue = input.value;

    const updateData = {
        [fieldName]: fieldValue
    };

    try {
        const response = await fetch(`/api/profile/${currentUser.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updateData)
        });

        const data = await response.json();

        if (response.ok) {
            // Update currentUser object
            if (fieldName === 'username') {
                currentUser.username = fieldValue;
            } else if (fieldName === 'coupleName') {
                currentUser.coupleName = fieldValue;
            }
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            closeEditProfileModal();
            loadProfile();
            alert('Profile updated successfully!');
        } else {
            alert(data.error || 'Failed to update profile');
        }
    } catch (error) {
        alert('Error updating profile');
        console.error(error);
    }
}

// Profile Picture Functions
function handleProfilePicPreview(e) {
    const file = e.target.files[0];
    const preview = document.getElementById('profilePicPreview');
    
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            preview.innerHTML = `
                <div class="preview-item">
                    <img src="${e.target.result}" alt="Profile picture preview">
                </div>
            `;
        };
        reader.readAsDataURL(file);
    }
}

function closeProfilePicModal() {
    profilePicModal.classList.remove('active');
    profilePicForm.reset();
    document.getElementById('profilePicPreview').innerHTML = '';
}

async function handleProfilePicUpload(e) {
    e.preventDefault();

    const formData = new FormData();
    const file = document.getElementById('profilePicInput').files[0];
    
    if (!file) {
        alert('Please select an image');
        return;
    }

    formData.append('profilePicture', file);

    try {
        const response = await fetch(`/api/profile/${currentUser.id}/picture`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            currentUser.profilePicture = data.filePath;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            closeProfilePicModal();
            loadProfile();
            alert('Profile picture updated!');
        } else {
            alert(data.error || 'Failed to upload picture');
        }
    } catch (error) {
        alert('Error uploading picture');
        console.error(error);
    }
}

// Utility Functions
function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

// Make functions available globally
window.viewMemory = viewMemory;
window.editEntry = editEntry;
window.deleteEntry = deleteEntry;
window.viewImage = viewImage;
window.removeExistingImage = removeExistingImage;