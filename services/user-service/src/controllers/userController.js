const User = require('../models/User');
const { ApiError } = require('../utils/apiError');
const { logger } = require('../utils/logger');
const { Op } = require('sequelize');

class UserController {
  async getProfile(req, res, next) {
    try {
      const user = await User.findByPk(req.user.id);
      
      if (!user) {
        throw new ApiError('User not found', 404);
      }

      res.json({
        success: true,
        data: { user }
      });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const allowedFields = ['firstName', 'lastName', 'phone', 'dateOfBirth', 'address'];
      const updateData = {};

      // Filter allowed fields
      Object.keys(req.body).forEach(field => {
        if (allowedFields.includes(field)) {
          updateData[field] = req.body[field];
        }
      });

      const [updatedRowsCount] = await User.update(updateData, {
        where: { id: req.user.id }
      });

      if (updatedRowsCount === 0) {
        throw new ApiError('User not found', 404);
      }

      const updatedUser = await User.findByPk(req.user.id);

      logger.info(`Profile updated for user: ${updatedUser.email}`);

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: { user: updatedUser }
      });
    } catch (error) {
      next(error);
    }
  }

  async getAllUsers(req, res, next) {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        role = '',
        isActive = '',
        sortBy = 'createdAt',
        sortOrder = 'DESC'
      } = req.query;

      const offset = (parseInt(page) - 1) * parseInt(limit);
      const whereClause = {};

      // Search functionality
      if (search) {
        whereClause[Op.or] = [
          { firstName: { [Op.iLike]: `%${search}%` } },
          { lastName: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } }
        ];
      }

      // Filter by role
      if (role) {
        whereClause.role = role;
      }

      // Filter by active status
      if (isActive !== '') {
        whereClause.isActive = isActive === 'true';
      }

      const { count, rows: users } = await User.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset,
        order: [[sortBy, sortOrder.toUpperCase()]],
        attributes: { exclude: ['password'] }
      });

      const totalPages = Math.ceil(count / parseInt(limit));

      res.json({
        success: true,
        data: {
          users,
          pagination: {
            currentPage: parseInt(page),
            totalPages,
            totalItems: count,
            itemsPerPage: parseInt(limit),
            hasNextPage: parseInt(page) < totalPages,
            hasPrevPage: parseInt(page) > 1
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getUserById(req, res, next) {
    try {
      const { id } = req.params;
      
      const user = await User.findByPk(id, {
        attributes: { exclude: ['password'] }
      });

      if (!user) {
        throw new ApiError('User not found', 404);
      }

      res.json({
        success: true,
        data: { user }
      });
    } catch (error) {
      next(error);
    }
  }

  async updateUser(req, res, next) {
    try {
      const { id } = req.params;
      const allowedFields = ['firstName', 'lastName', 'phone', 'dateOfBirth', 'address', 'role', 'isActive'];
      
      const updateData = {};
      Object.keys(req.body).forEach(field => {
        if (allowedFields.includes(field)) {
          updateData[field] = req.body[field];
        }
      });

      const [updatedRowsCount] = await User.update(updateData, {
        where: { id }
      });

      if (updatedRowsCount === 0) {
        throw new ApiError('User not found', 404);
      }

      const updatedUser = await User.findByPk(id, {
        attributes: { exclude: ['password'] }
      });

      logger.info(`User updated by admin - ID: ${id}`);

      res.json({
        success: true,
        message: 'User updated successfully',
        data: { user: updatedUser }
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteUser(req, res, next) {
    try {
      const { id } = req.params;
      
      // Prevent self-deletion
      if (id === req.user.id) {
        throw new ApiError('Cannot delete your own account', 400);
      }

      const deletedRowsCount = await User.destroy({ where: { id } });

      if (deletedRowsCount === 0) {
        throw new ApiError('User not found', 404);
      }

      logger.info(`User deleted by admin - ID: ${id}`);

      res.json({
        success: true,
        message: 'User deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  async getUserStats(req, res, next) {
    try {
      const totalUsers = await User.count();
      const activeUsers = await User.count({ where: { isActive: true } });
      const verifiedUsers = await User.count({ where: { isVerified: true } });
      const adminUsers = await User.count({ where: { role: 'admin' } });
      const merchantUsers = await User.count({ where: { role: 'merchant' } });
      const customerUsers = await User.count({ where: { role: 'customer' } });

      // Users registered in the last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const recentUsers = await User.count({
        where: {
          createdAt: {
            [Op.gte]: thirtyDaysAgo
          }
        }
      });

      res.json({
        success: true,
        data: {
          stats: {
            total: totalUsers,
            active: activeUsers,
            verified: verifiedUsers,
            recent: recentUsers,
            byRole: {
              admin: adminUsers,
              merchant: merchantUsers,
              customer: customerUsers
            }
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();