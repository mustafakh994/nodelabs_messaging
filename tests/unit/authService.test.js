/**
 * AuthService Unit Tests
 * Tests business logic for authentication
 */

// Mock dependencies before requiring service
jest.mock('../src/repositories', () => ({
    userRepository: {
        findByEmailOrUsername: jest.fn(),
        findByEmail: jest.fn(),
        findById: jest.fn(),
        create: jest.fn(),
        save: jest.fn(),
    },
}));

jest.mock('../src/config/redis', () => ({
    getRedisClient: jest.fn(() => ({
        set: jest.fn().mockResolvedValue('OK'),
        get: jest.fn().mockResolvedValue(null),
        del: jest.fn().mockResolvedValue(1),
    })),
}));

const { userRepository } = require('../src/repositories');
const authService = require('../src/services/authService');

describe('AuthService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('register', () => {
        it('should throw error if user already exists', async () => {
            userRepository.findByEmailOrUsername.mockResolvedValue({
                email: 'test@example.com',
            });

            await expect(
                authService.register('testuser', 'test@example.com', 'password123')
            ).rejects.toThrow('Bu email adresi zaten kullanılıyor');
        });

        it('should create user and return tokens if user does not exist', async () => {
            const mockUser = {
                _id: '507f1f77bcf86cd799439011',
                username: 'testuser',
                email: 'test@example.com',
            };

            userRepository.findByEmailOrUsername.mockResolvedValue(null);
            userRepository.create.mockResolvedValue(mockUser);

            const result = await authService.register('testuser', 'test@example.com', 'password123');

            expect(result).toHaveProperty('user');
            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(result.user.email).toBe('test@example.com');
        });
    });

    describe('login', () => {
        it('should throw error for invalid email', async () => {
            userRepository.findByEmail.mockResolvedValue(null);

            await expect(
                authService.login('nonexistent@example.com', 'password123')
            ).rejects.toThrow('Geçersiz email veya şifre');
        });

        it('should throw error for inactive user', async () => {
            userRepository.findByEmail.mockResolvedValue({
                isActive: false,
            });

            await expect(
                authService.login('test@example.com', 'password123')
            ).rejects.toThrow('Hesabınız devre dışı bırakılmış');
        });

        it('should throw error for wrong password', async () => {
            const mockUser = {
                _id: '507f1f77bcf86cd799439011',
                email: 'test@example.com',
                isActive: true,
                comparePassword: jest.fn().mockResolvedValue(false),
            };
            userRepository.findByEmail.mockResolvedValue(mockUser);

            await expect(
                authService.login('test@example.com', 'wrongpassword')
            ).rejects.toThrow('Geçersiz email veya şifre');
        });

        it('should return tokens for valid credentials', async () => {
            const mockUser = {
                _id: '507f1f77bcf86cd799439011',
                email: 'test@example.com',
                username: 'testuser',
                isActive: true,
                lastSeen: new Date(),
                comparePassword: jest.fn().mockResolvedValue(true),
            };
            userRepository.findByEmail.mockResolvedValue(mockUser);
            userRepository.save.mockResolvedValue(mockUser);

            const result = await authService.login('test@example.com', 'password123');

            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(result.user.email).toBe('test@example.com');
        });
    });

    describe('generateAccessToken', () => {
        it('should generate a valid JWT token', () => {
            const mockUser = {
                _id: '507f1f77bcf86cd799439011',
                email: 'test@example.com',
                username: 'testuser',
            };

            const token = authService.generateAccessToken(mockUser);

            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
        });
    });

    describe('generateRefreshToken', () => {
        it('should generate a valid refresh token', () => {
            const mockUser = {
                _id: '507f1f77bcf86cd799439011',
            };

            const token = authService.generateRefreshToken(mockUser);

            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3);
        });
    });
});
