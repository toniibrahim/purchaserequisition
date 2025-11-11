import { Router, Request, Response } from 'express';
import AuthMiddleware from '../middleware/auth.middleware';
import fileUploadService, { upload } from '../services/fileUpload.service';
import logger from '../utils/logger';
import fs from 'fs';

const router = Router();

// All routes require authentication
router.use(AuthMiddleware.authenticate);

// Upload files for PR
router.post(
    '/upload/:prid',
    upload.array('files', 10),
    async (req: Request, res: Response) => {
        try {
            const prid = parseInt(req.params.prid);
            const userId = (req as any).user.userid;
            const files = req.files as Express.Multer.File[];

            if (!files || files.length === 0) {
                res.status(400).json({
                    success: false,
                    message: 'No files uploaded'
                });
                return;
            }

            const attachments = [];

            for (const file of files) {
                const attachment = await fileUploadService.saveAttachment(
                    prid,
                    file.originalname,
                    file.path,
                    file.size,
                    file.mimetype,
                    userId
                );
                attachments.push(attachment);
            }

            logger.info('Files uploaded', { prid, count: files.length, userId });

            res.json({
                success: true,
                message: `${files.length} file(s) uploaded successfully`,
                data: attachments
            });
        } catch (error: any) {
            logger.error('Error uploading files:', error);
            res.status(500).json({
                success: false,
                message: 'Error uploading files'
            });
        }
    }
);

// Get attachments for PR
router.get('/pr/:prid', async (req: Request, res: Response) => {
    try {
        const prid = parseInt(req.params.prid);
        const attachments = await fileUploadService.getAttachments(prid);

        res.json({
            success: true,
            data: attachments
        });
    } catch (error: any) {
        logger.error('Error getting attachments:', error);
        res.status(500).json({
            success: false,
            message: 'Error getting attachments'
        });
    }
});

// Download attachment
router.get('/download/:id', async (req: Request, res: Response) => {
    try {
        const attachmentId = parseInt(req.params.id);
        const filePath = await fileUploadService.getFilePath(attachmentId);

        if (!filePath || !fs.existsSync(filePath)) {
            res.status(404).json({
                success: false,
                message: 'File not found'
            });
            return;
        }

        res.download(filePath);
    } catch (error: any) {
        logger.error('Error downloading file:', error);
        res.status(500).json({
            success: false,
            message: 'Error downloading file'
        });
    }
});

// Delete attachment
router.delete('/:id', async (req: Request, res: Response) => {
    try {
        const attachmentId = parseInt(req.params.id);
        await fileUploadService.deleteAttachment(attachmentId);

        logger.info('Attachment deleted', {
            attachmentId,
            deletedBy: (req as any).user.userid
        });

        res.json({
            success: true,
            message: 'Attachment deleted successfully'
        });
    } catch (error: any) {
        logger.error('Error deleting attachment:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting attachment'
        });
    }
});

export default router;
