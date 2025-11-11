import multer from 'multer';
import path from 'path';
import fs from 'fs';
import pool from '../config/database';
import logger from '../utils/logger';

const UPLOAD_DIR = process.env.UPLOAD_PATH || './uploads';
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760'); // 10MB default

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        const name = path.basename(file.originalname, ext);
        cb(null, `${name}-${uniqueSuffix}${ext}`);
    }
});

// File filter
const fileFilter = (req: any, file: any, cb: any) => {
    // Allowed file types
    const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'image/jpeg',
        'image/png',
        'image/gif',
        'text/plain',
        'text/csv'
    ];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error(`File type ${file.mimetype} is not allowed`), false);
    }
};

// Multer upload configuration
export const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 10 // Maximum 10 files per upload
    }
});

class FileUploadService {
    // Save file attachment to database
    async saveAttachment(
        prid: number,
        filename: string,
        filepath: string,
        filesize: number,
        filetype: string,
        uploadedby: number
    ): Promise<any> {
        const query = `
            INSERT INTO PRAttachments (PRID, FileName, FilePath, FileSize, FileType, UploadedBy)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `;

        const result = await pool.query(query, [
            prid,
            filename,
            filepath,
            filesize,
            filetype,
            uploadedby
        ]);

        return result.rows[0];
    }

    // Get attachments for PR
    async getAttachments(prid: number): Promise<any[]> {
        const query = `
            SELECT a.*, u.FullName as UploadedByName
            FROM PRAttachments a
            LEFT JOIN Users u ON a.UploadedBy = u.UserID
            WHERE a.PRID = $1
            ORDER BY a.UploadedDate DESC
        `;

        const result = await pool.query(query, [prid]);
        return result.rows;
    }

    // Delete attachment
    async deleteAttachment(attachmentId: number): Promise<void> {
        // Get file path first
        const getQuery = 'SELECT FilePath FROM PRAttachments WHERE AttachmentID = $1';
        const result = await pool.query(getQuery, [attachmentId]);

        if (result.rows.length > 0) {
            const filePath = result.rows[0].filepath;

            // Delete from database
            await pool.query('DELETE FROM PRAttachments WHERE AttachmentID = $1', [attachmentId]);

            // Delete physical file
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                logger.info('File deleted', { attachmentId, filePath });
            }
        }
    }

    // Get file path
    async getFilePath(attachmentId: number): Promise<string | null> {
        const query = 'SELECT FilePath FROM PRAttachments WHERE AttachmentID = $1';
        const result = await pool.query(query, [attachmentId]);

        if (result.rows.length > 0) {
            return result.rows[0].filepath;
        }

        return null;
    }

    // Validate file size
    validateFileSize(size: number): boolean {
        return size <= MAX_FILE_SIZE;
    }

    // Get file extension
    getFileExtension(filename: string): string {
        return path.extname(filename).toLowerCase();
    }

    // Get MIME type
    getMimeType(filename: string): string {
        const ext = this.getFileExtension(filename);
        const mimeTypes: { [key: string]: string } = {
            '.pdf': 'application/pdf',
            '.doc': 'application/msword',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.xls': 'application/vnd.ms-excel',
            '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.txt': 'text/plain',
            '.csv': 'text/csv'
        };

        return mimeTypes[ext] || 'application/octet-stream';
    }

    // Clean up old temp files
    async cleanupTempFiles(olderThanDays: number = 7): Promise<void> {
        const tempDir = path.join(UPLOAD_DIR, 'temp');
        if (!fs.existsSync(tempDir)) return;

        const files = fs.readdirSync(tempDir);
        const now = Date.now();
        const maxAge = olderThanDays * 24 * 60 * 60 * 1000;

        for (const file of files) {
            const filePath = path.join(tempDir, file);
            const stats = fs.statSync(filePath);

            if (now - stats.mtimeMs > maxAge) {
                fs.unlinkSync(filePath);
                logger.info('Temp file cleaned up', { filePath });
            }
        }
    }
}

export default new FileUploadService();
