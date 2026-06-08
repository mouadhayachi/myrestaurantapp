import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello() {
    // Returning an object so it automatically converts to JSON
    return { message: 'hello my restaurant' }; 
  }
}