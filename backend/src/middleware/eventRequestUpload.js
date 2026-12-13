const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const uploadRoot = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, "../../uploads"));
const mediaDirectory = path.join(uploadRoot, "event-requests", "media");
const privateDirectory = path.join(uploadRoot, "event-requests", "private");

fs.mkdirSync(mediaDirectory, { recursive: true });
fs.mkdirSync(privateDirectory, { recursive: true });

const extensionForMime = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf"
};

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, ["verificationDocuments", "organizerResponseDocuments"].includes(file.fieldname) ? privateDirectory : mediaDirectory);
    },
    filename: (req, file, callback) => {
        callback(null, `${crypto.randomUUID()}${extensionForMime[file.mimetype] || ".bin"}`);
    }
});

const documentMimes = new Set([
    "image/jpeg",
    "image/png",
    "application/pdf"
]);

const parser = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 12,
        fields: 40,
        fieldSize: 100 * 1024
    },
    fileFilter: (req, file, callback) => {
        const isDocument = ["verificationDocuments", "organizerResponseDocuments"].includes(file.fieldname);
        const supported = isDocument
            ? documentMimes.has(file.mimetype)
            : ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype);
        if (!supported) return callback(new Error("Unsupported file type. Use JPG, PNG, WebP or PDF for verification documents."));
        callback(null, true);
    }
});

const requestParser = parser.fields([
    { name: "poster", maxCount: 1 },
    { name: "banner", maxCount: 1 },
    { name: "additionalImages", maxCount: 5 },
    { name: "verificationDocuments", maxCount: 5 }
]);

const responseParser = parser.fields([
    { name: "organizerResponseDocuments", maxCount: 5 }
]);

const uploadEventRequestFiles = (req, res, next) => {
    requestParser(req, res, (error) => {
        if (!error) return next();
        cleanupUploadedFiles(req.files);
        const status = error instanceof multer.MulterError ? 400 : 415;
        return res.status(status).json({ success: false, message: error.message });
    });
};

const uploadOrganizerResponseFiles = (req, res, next) => {
    responseParser(req, res, (error) => {
        if (!error) return next();
        cleanupUploadedFiles(req.files);
        const status = error instanceof multer.MulterError ? 400 : 415;
        return res.status(status).json({ success: false, message: error.message });
    });
};

function cleanupUploadedFiles(files) {
    if (!files) return;
    Object.values(files).flat().forEach((file) => {
        if (file?.path) fs.promises.unlink(file.path).catch(() => {});
    });
}

function serializeUploadedFile(file, storageType) {
    if (!file) return null;
    return {
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        storageType,
        url: storageType === "public" ? `/uploads/event-requests/media/${file.filename}` : null
    };
}

module.exports = {
    uploadRoot,
    uploadEventRequestFiles,
    uploadOrganizerResponseFiles,
    cleanupUploadedFiles,
    serializeUploadedFile
};
