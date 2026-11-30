export interface IErrorDetail {
    field?: string;
    message?: string;
  }
  
  export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly errors?: IErrorDetail[];
  
    constructor(statusCode: number, message: string, errors?: IErrorDetail[]) {
      super(message);
      this.statusCode = statusCode;
      this.isOperational = true;
      //this.errors = errors;
  
      Object.setPrototypeOf(this, new.target.prototype);
      Error.captureStackTrace(this, this.constructor);
    }
  }