import { api } from "./api";

export interface UploadResult {
  url: string;
  publicId: string;
  bytes?: number;
  format?: string;
  width?: number;
  height?: number;
  resourceType?: string;
}

export const uploadApi = {
  file: (file: File, folder = "moksha-sewa/gallery") => {
    const formData = new FormData();
    formData.append("file", file);
    return api.postForm<UploadResult>(`/uploads?folder=${encodeURIComponent(folder)}`, formData);
  },
  /** Admin → Media Feed: a picture, a video or an audio recording (MP3, WAV, OGG, M4A) */
  media: (file: File, folder = "moksha-sewa/media-feed") => {
    const formData = new FormData();
    formData.append("file", file);
    return api.postForm<UploadResult>(`/uploads/media?folder=${encodeURIComponent(folder)}`, formData, { timeoutMs: 300_000 });
  },
};

