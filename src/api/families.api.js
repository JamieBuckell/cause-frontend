import { httpClient } from "@/api/core/httpClient";
import { requiredPathParam } from "@/api/core/pathParams";

export const getFamilies = async () => await httpClient.get(`/families/list`);

export const getFamilyByRequest = async (requestId) =>
  await httpClient.get(
    `/families/get-by-request/${requiredPathParam(requestId, "requestId")}`
  );

export const getFamilyByOrganisation = async (organisationId) =>
  await httpClient.get(
    `/families/organisation/${requiredPathParam(
      organisationId,
      "organisationId"
    )}`
  );

export const listFamilies = async (campaignId, body = {}) =>
  await httpClient.post(
    `/families/list/${requiredPathParam(campaignId, "campaignId")}`,
    body
  );

export const updateFamily = async (body) =>
  await httpClient.post(`/families/update`, body);

export const createFamily = async (body) =>
  await httpClient.post(`/families/create`, body);

export const splitFamily = async (body) =>
  await httpClient.post(`/families/split`, body);

export const deleteFamily = async (familyId) =>
  await httpClient.post(
    `/families/delete/${requiredPathParam(familyId, "familyId")}`
  );

export const allocateFamily = async (body) =>
  await httpClient.post(`/families/allocate`, body);

export const unallocateFamily = async (body) =>
  await httpClient.post(`/families/allocate/remove`, body);

export const emailFamilyAssignment = async (body) =>
  await httpClient.post(`/families/email-assignment`, body);

export const checkHamper = async (body) =>
  await httpClient.post(`/hampers/check`, body, { skipNetworkErrorRedirect: true, timeout: 20000 });

export const recieveHamper = async (body) =>
  await httpClient.post(`/hampers/receive`, body, { skipNetworkErrorRedirect: true, timeout: 20000 });

export const markDirectHamper = async (body) =>
  await httpClient.post(`/hampers/mark-direct`, body);

export const markDirectHampersBulk = async (body) =>
  await httpClient.post(`/hampers/mark-direct-bulk`, body);

export const getHamperOverview = async (hamperId, campaignId) =>
  await httpClient.get(
    `/hampers/get-overview/${requiredPathParam(hamperId, "hamperId")}?campaignId=${requiredPathParam(campaignId, "campaignId")}`
  );

export const getHamperFeedbackLabels = async (body) =>
  httpClient.post(`/feedback/hampers/generate`, body);

export const getUndelivered = async (campaignId) =>
  await httpClient.get(`/hampers/undelivered?campaignId=${requiredPathParam(campaignId, "campaignId")}`);

export const getUndelivereDonors = async (campaignId) =>
  await httpClient.get(`/hampers/undelivered-donors?campaignId=${requiredPathParam(campaignId, "campaignId")}`);

export const getScannerCampaign = async () =>
  await httpClient.get(`/hampers/current-campaign`, { skipNetworkErrorRedirect: true, timeout: 20000 });

export const hamperNotes = async (body) => await httpClient.post(`/hampers/notes`, body);
