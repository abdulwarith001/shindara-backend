export const successResponse = (data: any, message: string = "Success") => {
  return {
    status: "success",
    message,
    data,
  };
};

export const errorResponse = (message: string, statusCode: number = 500) => {
  return {
    status: statusCode >= 400 && statusCode < 500 ? "fail" : "error",
    message,
    statusCode,
  };
};

