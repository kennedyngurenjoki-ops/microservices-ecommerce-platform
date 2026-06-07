const express = require('express');
const { body, query, param } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

// Profile update validation
const profileUpdateValidation = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('phone')
    .optional()
    .matches(/^[\+]?[1-9][\d]{0,15}$/)
    .withMessage('Please provide a valid phone number'),
  body('dateOfBirth')
    .optional()
    .isISO8601()
    .withMessage('Please provide a valid date of birth'),
  body('address')
    .optional()
    .isObject()
    .withMessage('Address must be an object')
];

// Admin user update validation
const adminUserUpdateValidation = [
  ...profileUpdateValidation,
  body('role')
    .optional()
    .isIn(['customer', 'admin', 'merchant'])
    .withMessage('Role must be one of: customer, admin, merchant'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean')
];

// Query validation for user list
const userListValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('search')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search term must not exceed 100 characters'),
  query('role')
    .optional()
    .isIn(['customer', 'admin', 'merchant'])
    .withMessage('Role must be one of: customer, admin, merchant'),
  query('isActive')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('isActive must be true or false'),
  query('sortBy')
    .optional()
    .isIn(['firstName', 'lastName', 'email', 'createdAt', 'lastLogin'])
    .withMessage('sortBy must be one of: firstName, lastName, email, createdAt, lastLogin'),
  query('sortOrder')
    .optional()
    .isIn(['ASC', 'DESC'])
    .withMessage('sortOrder must be ASC or DESC')
];

const idValidation = [
  param('id')
    .isUUID()
    .withMessage('Invalid user ID format')
];

// User profile routes (accessible by authenticated users)
router.get('/profile', authenticate, userController.getProfile);
router.put('/profile', authenticate, profileUpdateValidation, validate, userController.updateProfile);

// Admin-only routes
router.get('/', 
  authenticate, 
  authorize(['admin']), 
  userListValidation, 
  validate, 
  userController.getAllUsers
);

router.get('/stats', 
  authenticate, 
  authorize(['admin']), 
  userController.getUserStats
);

router.get('/:id', 
  authenticate, 
  authorize(['admin']), 
  idValidation, 
  validate, 
  userController.getUserById
);

router.put('/:id', 
  authenticate, 
  authorize(['admin']), 
  idValidation, 
  adminUserUpdateValidation, 
  validate, 
  userController.updateUser
);

router.delete('/:id', 
  authenticate, 
  authorize(['admin']), 
  idValidation, 
  validate, 
  userController.deleteUser
);

module.exports = router;