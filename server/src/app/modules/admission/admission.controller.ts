import type { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../shared/catchAsync";
import sendResponse from "../../shared/sendResponse";
import { AdmissionService } from "./admission.service";
import type { ApplicationListQuery, ApplyPayload } from "./admission.validation";

const apply = catchAsync(async (req: Request, res: Response) => {
  const body = req.body as ApplyPayload;
  // a bot: answer as if sent, keep nothing
  if (!body.website) await AdmissionService.apply(req.hostname, body);
  sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: "Application sent", data: null });
});

const list = catchAsync(async (req: Request, res: Response) => {
  const { data, meta } = await AdmissionService.list(req.auth!.schoolId!, req.query as unknown as ApplicationListQuery);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Applications retrieved", meta, data });
});

const updateStatus = catchAsync(async (req: Request, res: Response) => {
  const data = await AdmissionService.updateStatus(req.auth!.schoolId!, req.params.id as string, req.body);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Application updated", data });
});

export const AdmissionController = { apply, list, updateStatus };
