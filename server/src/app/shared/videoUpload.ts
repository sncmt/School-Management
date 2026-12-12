import type { NextFunction, Request, RequestHandler, Response } from "express";
import httpStatus from "http-status";
import multer from "multer";
import { AppError } from "../errorHandler/AppError";

/*
 * The homepage's video: one MP4 in the "file" field, up to 10 MB, stored as it is (no video
 * tools on the server). The type is read from the file itself, never trusted from the browser.
 * Its length (20 seconds) is checked by the browser before it is sent.
 */

const MAX_BYTES = 10 * 1024 * 1024;

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } }).single("file");

// an MP4 starts with an "ftyp" box naming its kind; phones' .mov ("qt  ") and HEIC photos differ
const MP4_BRANDS = new Set(["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "MSNV", "dash"]);
const isMp4 = (buffer: Buffer) => buffer.subarray(4, 8).toString("latin1") === "ftyp" && MP4_BRANDS.has(buffer.subarray(8, 12).toString("latin1"));

export const videoUploadMiddleware: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  upload(req, res, (error: unknown) => {
    if (!error) {
      if (!req.file) return next(new AppError("Choose a video to upload", httpStatus.BAD_REQUEST));
      if (!isMp4(req.file.buffer)) return next(new AppError("Upload an MP4 video", httpStatus.UNSUPPORTED_MEDIA_TYPE));
      return next();
    }
    if (error instanceof multer.MulterError) {
      return next(
        error.code === "LIMIT_FILE_SIZE"
          ? new AppError("The video is too large. The limit is 10 MB", 413)
          : new AppError('Upload one video in the "file" field', httpStatus.BAD_REQUEST),
      );
    }
    next(error);
  });
};
