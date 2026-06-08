import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

// The string 'hello' inside @Controller() means this will be at /api/hello
@Controller('hello') 
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello() {
    return this.appService.getHello();
  }
}