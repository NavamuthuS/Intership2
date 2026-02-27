const GOOGLE_SHEET_URL = "https://script.google.com/macros/s/AKfycbzJ7k3dFWmSI00TA_p0kAKMAkcQZQ2Kf24Q3sEviQ-KFRv779b5qDBXXulsptnmHfVG1Q/exec";

const DB = {
    get: (key) => JSON.parse(localStorage.getItem(`scs_${key}`)) || [],
    set: (key, val) => localStorage.setItem(`scs_${key}`, JSON.stringify(val)),
};

// Global variable for temporary job storage
let currentApplyingJob = null;

// Default Admin Init
if (!DB.get('users').length) {
    DB.set('users', [{ email: 'admin@college.edu', password: 'admin', role: 'admin', name: 'Admin User' }]);
}

let currentUser = JSON.parse(localStorage.getItem('scs_current_user')) || null;

function init() {
    currentUser ? showDashboard() : showPage('page-role-selection');
}

function showPage(id) {
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    const target = document.getElementById(id);
    if(target) target.classList.remove('hidden');
}

// NAVIGATION
function showAuthPage(role) {
    if (role === 'admin') showForm('admin-login');
    else showPage('page-student-choice');
}

function showForm(formId) {
    showPage('page-auth');
    document.querySelectorAll('#form-container > div').forEach(f => f.classList.add('hidden'));
    document.getElementById(`${formId}-form`).classList.remove('hidden');
    
    const backBtn = document.getElementById('auth-back-btn');
    backBtn.onclick = () => (formId === 'admin-login') ? showPage('page-role-selection') : showPage('page-student-choice');
}

// AUTH LOGIC
function login(role) {
    const email = role === 'admin' ? document.getElementById('admin-login-email').value : document.getElementById('st-login-email').value;
    const pass = role === 'admin' ? document.getElementById('admin-login-password').value : document.getElementById('st-login-password').value;
    
    const user = DB.get('users').find(u => u.email === email && u.password === pass && u.role === role);
    if (user) {
        currentUser = user;
        localStorage.setItem('scs_current_user', JSON.stringify(user));
        showDashboard();
    } else { alert("Login failed! Check email or password."); }
}

async function register() {
    const newUser = {
        name: document.getElementById('reg-name').value,
        dept: document.getElementById('reg-dept').value,
        regno: document.getElementById('reg-no').value,
        cgpa: parseFloat(document.getElementById('reg-cgpa').value),
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        role: 'student'
    };

    if(!newUser.name || !newUser.email || !newUser.password || !newUser.dept) {
        alert("Please fill all fields!");
        return;
    }

    const users = DB.get('users');
    users.push(newUser);
    DB.set('users', users);

    try {
        await fetch(GOOGLE_SHEET_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newUser)
        });
        alert("Registered Successfully!");
        showForm('student-login');
    } catch (error) {
        alert("Registered locally, cloud sync failed.");
        showForm('student-login');
    }
}

// DASHBOARD ROUTING
function showDashboard() {
    if (currentUser.role === 'admin') {
        showPage('page-admin-dashboard');
        renderAdminData();
    } else {
        showPage('page-student-dashboard');
        renderStudentData();
    }
}

// JOB APPLICATION FLOW
function applyForJob(jobCompany, jobRole) {
    const applications = DB.get('applications');
    const alreadyApplied = applications.find(a => a.email === currentUser.email && a.company === jobCompany && a.role === jobRole);
    
    if (alreadyApplied) {
        alert("Already applied for this position!");
        return;
    }

    currentApplyingJob = { company: jobCompany, role: jobRole };
    showPage('page-application-form');

    document.getElementById('applying-job-info').innerText = `Applying for: ${jobRole} at ${jobCompany}`;
    document.getElementById('app-name').value = currentUser.name;
    document.getElementById('app-email').value = currentUser.email;
    document.getElementById('app-dept').value = currentUser.dept || "";
}

const appForm = document.getElementById('job-app-details-form');
if(appForm) {
    appForm.onsubmit = function(e) {
        e.preventDefault();
        const applications = DB.get('applications');
        const newApp = {
            studentName: document.getElementById('app-name').value,
            email: document.getElementById('app-email').value,
            dept: document.getElementById('app-dept').value,
            dob: document.getElementById('app-dob').value,
            reason: document.getElementById('app-reason').value,
            company: currentApplyingJob.company,
            role: currentApplyingJob.role,
            regno: currentUser.regno,
            date: new Date().toLocaleDateString()
        };

        applications.push(newApp);
        DB.set('applications', applications);
        alert(`Application submitted to ${currentApplyingJob.company} successfully!`);
        this.reset();
        showDashboard();
    };
}

// RENDER STUDENT DATA (With Scroll Logic)
function renderStudentData() {
    const welcomeEl = document.getElementById('st-welcome');
    welcomeEl.style.overflowX = "auto";
    welcomeEl.style.whiteSpace = "nowrap";
    welcomeEl.style.maxWidth = "100%";
    welcomeEl.style.paddingBottom = "10px";
    welcomeEl.style.display = "block";
    
    welcomeEl.innerText = `Welcome, ${currentUser.name} (${currentUser.dept})`;

    const jobs = DB.get('jobs');
    const apps = DB.get('applications');
    const eligible = jobs.filter(j => currentUser.cgpa >= j.cgpa);
    
    const list = document.getElementById('student-job-list');
    
    // Setting Scroll for Job List
    list.style.maxHeight = "70vh";
    list.style.overflowY = "auto";
    list.style.paddingRight = "10px";
    list.style.display = "grid"; // Grid layout maintain panna

    list.innerHTML = eligible.length === 0 ? "<p class='glass-card'>No matching jobs found based on your CGPA.</p>" : 
    eligible.map(j => {
        const isApplied = apps.find(a => a.email === currentUser.email && a.company === j.company && a.role === j.role);
        return `
            <div class="glass-card">
                <h3 style="color: var(--accent);">${j.company}</h3>
                <p><b>Role:</b> ${j.role}</p>
                <p><b>📍 Location:</b> ${j.location || 'N/A'}</p>
                <p><b>💰 Salary:</b> ${j.salary || 'N/A'}</p>
                <p><b>📅 Deadline:</b> ${j.deadline}</p>
                ${isApplied 
                    ? `<button class="btn" style="background: #10b981; cursor: default; width:100%;">Applied ✓</button>` 
                    : `<button class="btn btn-primary" style="width:100%;" onclick="applyForJob('${j.company}', '${j.role}')">Apply Now</button>`
                }
            </div>`;
    }).join('');
}

// RENDER ADMIN DATA
function renderAdminData() {
    const students = DB.get('users').filter(u => u.role === 'student');
    document.getElementById('admin-all-students-list').innerHTML = students.map(s => `
        <tr><td>${s.name}</td><td>${s.dept}</td><td>${s.regno}</td><td>${s.cgpa}</td></tr>
    `).join('');

    const jobs = DB.get('jobs');
    const jobList = document.getElementById('admin-jobs-section');
    jobList.innerHTML = jobs.length === 0 ? "<p>No jobs posted yet.</p>" : 
    jobs.map(j => `
        <div class="glass-card">
            <h4>${j.company}</h4>
            <p>${j.role} | Min CGPA: ${j.cgpa}</p>
        </div>
    `).join('');
}

// JOB POSTING
function addNewJob() {
    const jobs = DB.get('jobs');
    const newJob = {
        company: document.getElementById('job-company').value,
        role: document.getElementById('job-role').value,
        cgpa: parseFloat(document.getElementById('job-cgpa').value),
        salary: document.getElementById('job-salary').value,
        location: document.getElementById('job-location').value,
        deadline: document.getElementById('job-deadline').value
    };
    if(!newJob.company || isNaN(newJob.cgpa)) return alert("Fill all details correctly!");
    
    jobs.push(newJob);
    DB.set('jobs', jobs);
    closeModal();
    renderAdminData();
}

// HELPERS
function switchAdminTab(tab) {
    document.getElementById('admin-students-section').classList.toggle('hidden', tab !== 'students');
    document.getElementById('admin-jobs-section').classList.toggle('hidden', tab !== 'jobs');
}
function openModal() { document.getElementById('modal-container').classList.remove('hidden'); }
function closeModal() { document.getElementById('modal-container').classList.add('hidden'); }
function logout() { localStorage.removeItem('scs_current_user'); location.reload(); }

init();