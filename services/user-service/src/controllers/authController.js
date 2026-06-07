const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ApiError } = require('../utils/apiError');
const { logger } = require('../utils/logger');
const emailService = require('../services/emailService');

class AuthController {
  async register(req, res, next) {
    try {
      const { email, password, firstName, lastName, phone } = req.body;

      // Check if user already exists
      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
        throw new ApiError('Email already registered', 409);
      }

      // Generate verification token
      const verificationToken = crypto.randomBytes(32).toString('hex');

      // Create user
      const user = await User.create({
        email,
        password,
        firstName,
        lastName,
        phone,
        verificationToken
      });

      // Send verification email
      await emailService.sendVerificationEmail(user.email, verificationToken);

      const token = user.generateAuthToken();
      const refreshToken = user.generateRefreshToken();

      logger.info(`New user registered: ${user.email}`);

      res.status(201).json({
        success: true,
        message: 'User registered successfully. Please check your email for verification.',
        data: {
          user,
          token,
          refreshToken
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body;

      // Find user by email
      const user = await User.findOne({
        where: { email, isActive: true },
        attributes: { include: ['password'] }
      });

      if (!user) {
        throw new ApiError('Invalid email or password', 401);
      }

      // Check password
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        throw new ApiError('Invalid email or password', 401);
      }

      // Update last login
      await user.update({ lastLogin: new Date() });

      const token = user.generateAuthToken();
      const refreshToken = user.generateRefreshToken();

      logger.info(`User logged in: ${user.email}`);

      res.json({
        success: true,
        message: 'Login successful',
        data: {
          user,
          token,
          refreshToken
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req, res, next) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        throw new ApiError('Refresh token is required', 400);
      }

      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
      const user = await User.findByPk(decoded.id);

      if (!user || !user.isActive) {
        throw new ApiError('Invalid refresh token', 401);
      }

      const newToken = user.generateAuthToken();
      const newRefreshToken = user.generateRefreshToken();

      res.json({
        success: true,
        data: {
          token: newToken,
          refreshToken: newRefreshToken
        }
      });
    } catch (error) {
      if (error.name === 'JsonWebTokenError') {
        error = new ApiError('Invalid refresh token', 401);
      }
      next(error);
    }
  }

  async verifyEmail(req, res, next) {
    try {
      const { token } = req.params;

      const user = await User.findOne({
        where: { verificationToken: token }
      });

      if (!user) {
        throw new ApiError('Invalid verification token', 400);
      }

      await user.update({
        isVerified: true,
        verificationToken: null
      });

      logger.info(`Email verified for user: ${user.email}`);

      res.json({
        success: true,
        message: 'Email verified successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;

      const user = await User.findOne({ where: { email, isActive: true } });
      if (!user) {
        // Don't reveal whether email exists
        return res.json({
          success: true,
          message: 'If the email exists, a password reset link has been sent.'
        });
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      await user.update({
        resetPasswordToken: resetToken,
        resetPasswordExpires: resetExpires
      });

      await emailService.sendPasswordResetEmail(user.email, resetToken);

      logger.info(`Password reset requested for user: ${user.email}`);

      res.json({
        success: true,
        message: 'If the email exists, a password reset link has been sent.'
      });
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { token, password } = req.body;

      const user = await User.findOne({
        where: {
          resetPasswordToken: token,
          resetPasswordExpires: { [require('sequelize').Op.gt]: new Date() }
        }
      });

      if (!user) {
        throw new ApiError('Invalid or expired reset token', 400);
      }

      await user.update({
        password,
        resetPasswordToken: null,
        resetPasswordExpires: null
      });

      logger.info(`Password reset completed for user: ${user.email}`);

      res.json({
        success: true,
        message: 'Password reset successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.user.id;

      const user = await User.findByPk(userId, {
        attributes: { include: ['password'] }
      });

      const isCurrentPasswordValid = await user.comparePassword(currentPassword);
      if (!isCurrentPasswordValid) {
        throw new ApiError('Current password is incorrect', 400);
      }

      await user.update({ password: newPassword });

      logger.info(`Password changed for user: ${user.email}`);

      res.json({
        success: true,
        message: 'Password changed successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res) {
    // In a stateless JWT system, logout is handled on the client side
    // Here we could implement token blacklisting if needed
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  }
}

module.exports = new AuthController();