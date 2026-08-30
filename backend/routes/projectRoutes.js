const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const {
  listProjects, getProject, createProject, updateProject, deleteProject
} = require('../controllers/projectController');

router.use(authenticate);

router.get('/', listProjects);
router.get('/:id', getProject);
router.post('/', authorize('admin', 'project_manager'), createProject);
router.put('/:id', authorize('admin', 'project_manager'), updateProject);
router.delete('/:id', authorize('admin'), deleteProject);

module.exports = router;
