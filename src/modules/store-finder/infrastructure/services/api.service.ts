// src/modules/store-finder/infrastructure/services/api.service.ts

import axios, { AxiosResponse, AxiosRequestConfig } from "axios";

export class ApiService {
  private readonly timeout: number;
  private readonly userAgent: string;

  constructor(timeout: number = 30000, userAgent: string = "Store-Finder-API/1.0") {
    this.timeout = timeout;
    this.userAgent = userAgent;
  }

  async get(url: string, params: any = {}, config: AxiosRequestConfig = {}): Promise<AxiosResponse> {
    return axios.get(url, {
      params,
      timeout: this.timeout,
      headers: {
        "User-Agent": this.userAgent,
        "Accept": "application/json",
        ...config.headers,
      },
      ...config,
    });
  }

  hideApiKey(params: any): any {
    return {
      ...params,
      api_key: params.api_key ? "***hidden***" : undefined,
    };
  }
}