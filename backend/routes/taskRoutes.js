const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { listTasksForProject, createTask, updateTask, deleteTask } = require('../controllers/taskController');

router.use(authenticate);

// Nested under /api/projects/:projectId/tasks
router.get('/projects/:projectId/tasks', listTasksForProject);
router.post('/projects/:projectId/tasks', authorize('admin', 'project_manager'), createTask);
router.put('/tasks/:id', authorize('admin', 'project_manager'), updateTask);
router.delete('/tasks/:id', authorize('admin', 'project_manager'), deleteTask);

module.exports = router;
