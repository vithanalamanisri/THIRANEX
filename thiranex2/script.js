import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    updateDoc, 
    deleteDoc, 
    doc, 
    query, 
    where, 
    onSnapshot,
    orderBy,
    Timestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const auth = getAuth();
const db = getFirestore();
let currentFilter = 'all';
let editingTaskId = null;

// Toast notification
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.style.background = isError ? '#ef4444' : '#10b981';
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ============ AUTHENTICATION ============
document.getElementById('loginFormElement')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('Signed in successfully');
        e.target.reset();
    } catch (error) {
        showToast(error.message, true);
    }
});

document.getElementById('registerFormElement')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    
    if (password !== confirm) {
        showToast('Passwords do not match', true);
        return;
    }
    
    try {
        await createUserWithEmailAndPassword(auth, email, password);
        showToast('Account created successfully');
        e.target.reset();
    } catch (error) {
        showToast(error.message, true);
    }
});

window.logout = async () => {
    try {
        await signOut(auth);
        showToast('Logged out');
    } catch (error) {
        showToast(error.message, true);
    }
};

window.switchToRegister = () => {
    document.getElementById('loginForm').classList.remove('active');
    document.getElementById('registerForm').classList.add('active');
};

window.switchToLogin = () => {
    document.getElementById('registerForm').classList.remove('active');
    document.getElementById('loginForm').classList.add('active');
};

// ============ TASK MODALS ============
window.openTaskModal = () => {
    document.getElementById('taskModal').classList.add('active');
    document.getElementById('modalTitle').textContent = 'Create New Task';
    document.getElementById('taskForm').reset();
    editingTaskId = null;
};

window.closeTaskModal = () => {
    document.getElementById('taskModal').classList.remove('active');
};

window.closeEditModal = () => {
    document.getElementById('editModal').classList.remove('active');
    editingTaskId = null;
};

// ============ CREATE TASK ============
document.getElementById('taskForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    const title = document.getElementById('taskTitle').value;
    const description = document.getElementById('taskDescription').value;
    const priority = document.getElementById('taskPriority').value;
    const dueDate = document.getElementById('taskDueDate').value;
    const status = document.getElementById('taskStatus').value;
    
    if (!title.trim()) {
        showToast('Please enter a task title', true);
        return;
    }
    
    try {
        await addDoc(collection(db, 'tasks'), {
            title: title,
            description: description,
            priority: priority,
            dueDate: dueDate,
            status: status,
            userId: user.uid,
            createdAt: Timestamp.now()
        });
        showToast('Task created successfully');
        closeTaskModal();
    } catch (error) {
        showToast(error.message, true);
    }
});

// ============ UPDATE TASK ============
window.saveEditTask = async () => {
    const newTitle = document.getElementById('editTaskTitle').value;
    const newPriority = document.getElementById('editTaskPriority').value;
    
    if (!newTitle.trim()) {
        showToast('Please enter a task title', true);
        return;
    }
    
    try {
        const taskRef = doc(db, 'tasks', editingTaskId);
        await updateDoc(taskRef, {
            title: newTitle,
            priority: newPriority
        });
        showToast('Task updated successfully');
        closeEditModal();
    } catch (error) {
        showToast(error.message, true);
    }
};

// ============ COMPLETE TASK ============
window.completeTask = async (taskId, currentStatus) => {
    const newStatus = currentStatus === 'pending' ? 'completed' : 'pending';
    try {
        const taskRef = doc(db, 'tasks', taskId);
        await updateDoc(taskRef, { status: newStatus });
        showToast(`Task marked as ${newStatus}`);
    } catch (error) {
        showToast(error.message, true);
    }
};

// ============ EDIT TASK ============
window.editTask = (taskId, title, priority) => {
    editingTaskId = taskId;
    document.getElementById('editTaskTitle').value = title;
    document.getElementById('editTaskPriority').value = priority;
    document.getElementById('editModal').classList.add('active');
};

// ============ DELETE TASK ============
window.deleteTask = async (taskId) => {
    if (confirm('Are you sure you want to delete this task?')) {
        try {
            const taskRef = doc(db, 'tasks', taskId);
            await deleteDoc(taskRef);
            showToast('Task deleted successfully');
        } catch (error) {
            showToast(error.message, true);
        }
    }
};

// ============ FILTER TASKS ============
window.filterTasks = (filter) => {
    currentFilter = filter;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-filter') === filter) {
            btn.classList.add('active');
        }
    });
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-filter') === filter) {
            item.classList.add('active');
        }
    });
    
    const titles = { all: 'All Tasks', pending: 'Pending Tasks', completed: 'Completed Tasks' };
    document.getElementById('filterTitle').textContent = titles[filter];
};

// ============ LOAD TASKS WITH REAL-TIME UPDATES ============
function loadTasks() {
    const user = auth.currentUser;
    if (!user) return;
    
    let tasksQuery;
    if (currentFilter === 'all') {
        tasksQuery = query(
            collection(db, 'tasks'),
            where('userId', '==', user.uid),
            orderBy('createdAt', 'desc')
        );
    } else {
        tasksQuery = query(
            collection(db, 'tasks'),
            where('userId', '==', user.uid),
            where('status', '==', currentFilter),
            orderBy('createdAt', 'desc')
        );
    }
    
    onSnapshot(tasksQuery, (snapshot) => {
        const searchTerm = document.getElementById('searchInput')?.value.toLowerCase() || '';
        let tasks = [];
        let pendingCount = 0;
        let completedCount = 0;
        
        snapshot.forEach((doc) => {
            const task = { id: doc.id, ...doc.data() };
            if (task.status === 'pending') pendingCount++;
            if (task.status === 'completed') completedCount++;
            
            if (!searchTerm || task.title.toLowerCase().includes(searchTerm)) {
                tasks.push(task);
            }
        });
        
        // Update counts
        document.getElementById('totalTasksCount').textContent = snapshot.size;
        document.getElementById('pendingTasksCount').textContent = pendingCount;
        document.getElementById('completedTasksCount').textContent = completedCount;
        document.getElementById('allCount').textContent = snapshot.size;
        document.getElementById('pendingCount').textContent = pendingCount;
        document.getElementById('completedCount').textContent = completedCount;
        
        // Render table
        const tbody = document.getElementById('tasksListBody');
        
        if (tasks.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-row">
                    <td colspan="5">
                        <div class="empty-state">
                            <i class="fas fa-inbox"></i>
                            <p>No tasks found</p>
                            <button onclick="openTaskModal()" class="btn-link">Create your first task</button>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }
        
        tbody.innerHTML = tasks.map(task => `
            <tr>
                <td>
                    <div class="task-title ${task.status === 'completed' ? 'completed' : ''}">
                        ${escapeHtml(task.title)}
                    </div>
                    ${task.description ? `<div class="task-description">${escapeHtml(task.description.substring(0, 60))}${task.description.length > 60 ? '...' : ''}</div>` : ''}
                </td>
                <td>
                    <span class="priority-badge priority-${task.priority}">
                        ${task.priority === 'high' ? 'High' : task.priority === 'medium' ? 'Medium' : 'Low'}
                    </span>
                </td>
                <td>
                    <span class="status-badge status-${task.status}">
                        ${task.status === 'pending' ? 'Pending' : 'Completed'}
                    </span>
                </td>
                <td style="font-size: 12px; color: #64748b;">
                    ${task.createdAt ? new Date(task.createdAt.toDate()).toLocaleDateString() : 'Recently'}
                </td>
                <td>
                    <div class="action-buttons">
                        <button onclick="completeTask('${task.id}', '${task.status}')" class="action-btn complete">
                            <i class="fas fa-${task.status === 'pending' ? 'check' : 'undo'}"></i>
                        </button>
                        <button onclick="editTask('${task.id}', '${escapeHtml(task.title)}', '${task.priority}')" class="action-btn edit">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button onclick="deleteTask('${task.id}')" class="action-btn delete">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    });
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

// Search functionality
document.getElementById('searchInput')?.addEventListener('input', () => loadTasks());

// ============ AUTH STATE LISTENER ============
onAuthStateChanged(auth, (user) => {
    if (user) {
        document.getElementById('authContainer').style.display = 'none';
        document.getElementById('dashboardContainer').style.display = 'flex';
        document.getElementById('userEmail').textContent = user.email;
        loadTasks();
    } else {
        document.getElementById('authContainer').style.display = 'flex';
        document.getElementById('dashboardContainer').style.display = 'none';
        switchToLogin();
    }
});