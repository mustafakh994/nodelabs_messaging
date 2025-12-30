/**
 * MessageService Unit Tests
 * Tests business logic for message operations
 */

// Mock dependencies
jest.mock('../src/repositories', () => ({
    messageRepository: {
        findByConversation: jest.fn(),
        create: jest.fn(),
        markAsRead: jest.fn(),
        findByIdAndSender: jest.fn(),
        update: jest.fn(),
        deleteById: jest.fn(),
    },
    conversationRepository: {
        findByIdAndParticipant: jest.fn(),
    },
}));

jest.mock('../src/services/searchService', () => ({
    indexMessage: jest.fn().mockResolvedValue(true),
    searchMessages: jest.fn(),
}));

const { messageRepository, conversationRepository } = require('../src/repositories');
const { searchMessages } = require('../src/services/searchService');
const messageService = require('../src/services/messageService');

describe('MessageService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getMessages', () => {
        it('should throw error if conversation not found', async () => {
            conversationRepository.findByIdAndParticipant.mockResolvedValue(null);

            await expect(
                messageService.getMessages('conv123', 'user123', { page: 1, limit: 50 })
            ).rejects.toThrow('Sohbet bulunamadı');
        });

        it('should return messages with pagination', async () => {
            const mockConversation = { _id: 'conv123' };
            const mockMessages = [
                { _id: 'msg1', content: 'Hello', sender: { username: 'user1' } },
                { _id: 'msg2', content: 'Hi', sender: { username: 'user2' } },
            ];

            conversationRepository.findByIdAndParticipant.mockResolvedValue(mockConversation);
            messageRepository.findByConversation.mockResolvedValue({
                messages: mockMessages,
                total: 2,
                page: 1,
                limit: 50,
                pages: 1,
            });
            messageRepository.markAsRead.mockResolvedValue({ modifiedCount: 1 });

            const result = await messageService.getMessages('conv123', 'user123', { page: 1, limit: 50 });

            expect(result.messages).toHaveLength(2);
            expect(result.pagination.total).toBe(2);
            expect(messageRepository.markAsRead).toHaveBeenCalledWith('conv123', 'user123');
        });
    });

    describe('sendMessage', () => {
        it('should throw error if conversation not found', async () => {
            conversationRepository.findByIdAndParticipant.mockResolvedValue(null);

            await expect(
                messageService.sendMessage('conv123', 'user123', 'Hello')
            ).rejects.toThrow('Sohbet bulunamadı');
        });

        it('should create and return a new message', async () => {
            const mockConversation = { _id: 'conv123' };
            const mockMessage = {
                _id: 'msg1',
                conversation: 'conv123',
                sender: { _id: 'user123', username: 'testuser' },
                content: 'Hello',
                createdAt: new Date(),
            };

            conversationRepository.findByIdAndParticipant.mockResolvedValue(mockConversation);
            messageRepository.create.mockResolvedValue(mockMessage);

            const result = await messageService.sendMessage('conv123', 'user123', 'Hello');

            expect(result.content).toBe('Hello');
            expect(messageRepository.create).toHaveBeenCalledWith({
                conversation: 'conv123',
                sender: 'user123',
                content: 'Hello',
            });
        });
    });

    describe('updateMessage', () => {
        it('should throw error if message not found or not authorized', async () => {
            messageRepository.findByIdAndSender.mockResolvedValue(null);

            await expect(
                messageService.updateMessage('msg123', 'user123', 'Updated content')
            ).rejects.toThrow('Mesaj bulunamadı veya bu işlem için yetkiniz yok');
        });

        it('should update message content', async () => {
            const mockMessage = { _id: 'msg123', content: 'Original' };
            const updatedMessage = { _id: 'msg123', content: 'Updated content' };

            messageRepository.findByIdAndSender.mockResolvedValue(mockMessage);
            messageRepository.update.mockResolvedValue(updatedMessage);

            const result = await messageService.updateMessage('msg123', 'user123', 'Updated content');

            expect(result.content).toBe('Updated content');
        });
    });

    describe('deleteMessage', () => {
        it('should throw error if message not found', async () => {
            messageRepository.findByIdAndSender.mockResolvedValue(null);

            await expect(
                messageService.deleteMessage('msg123', 'user123')
            ).rejects.toThrow('Mesaj bulunamadı veya bu işlem için yetkiniz yok');
        });

        it('should delete message and return true', async () => {
            const mockMessage = { _id: 'msg123' };

            messageRepository.findByIdAndSender.mockResolvedValue(mockMessage);
            messageRepository.deleteById.mockResolvedValue(mockMessage);

            const result = await messageService.deleteMessage('msg123', 'user123');

            expect(result).toBe(true);
            expect(messageRepository.deleteById).toHaveBeenCalledWith('msg123');
        });
    });

    describe('search', () => {
        it('should throw error if query is empty', async () => {
            await expect(
                messageService.search('', { page: 1, limit: 20 })
            ).rejects.toThrow('Arama sorgusu gerekli');
        });

        it('should return search results with pagination', async () => {
            const mockResults = {
                hits: [
                    { _id: 'msg1', content: 'Hello world' },
                    { _id: 'msg2', content: 'Hello there' },
                ],
                total: 2,
            };

            searchMessages.mockResolvedValue(mockResults);

            const result = await messageService.search('Hello', { page: 1, limit: 20 });

            expect(result.results).toHaveLength(2);
            expect(result.pagination.total).toBe(2);
        });
    });
});
