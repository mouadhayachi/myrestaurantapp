"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const health_controller_1 = require("./health.controller");
describe('HealthController', () => {
    let controller;
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            controllers: [health_controller_1.HealthController],
        }).compile();
        controller = module.get(health_controller_1.HealthController);
    });
    it('should be defined', () => {
        expect(controller).toBeDefined();
    });
    it('should return a healthy status object', () => {
        const result = controller.checkHealth();
        expect(result.status).toBe('ok');
        expect(result.timestamp).toBeDefined();
        expect(result.uptime).toBeDefined();
        expect(result.environment).toBeDefined();
    });
});
//# sourceMappingURL=health.controller.spec.js.map