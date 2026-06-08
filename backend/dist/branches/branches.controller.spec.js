"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const branches_controller_1 = require("./branches.controller");
const branches_service_1 = require("./branches.service");
describe('BranchesController', () => {
    let controller;
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            controllers: [branches_controller_1.BranchesController],
            providers: [branches_service_1.BranchesService],
        }).compile();
        controller = module.get(branches_controller_1.BranchesController);
    });
    it('should be defined', () => {
        expect(controller).toBeDefined();
    });
});
//# sourceMappingURL=branches.controller.spec.js.map