export type TMeta = {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
};

export type TErrorDetail = {
  field: string;
  message: string;
};

export type TApiResponse<T> = {
  statusCode: number;
  success: boolean;
  message: string;
  data?: T;
  meta?: TMeta;
  errors?: TErrorDetail[];
};
