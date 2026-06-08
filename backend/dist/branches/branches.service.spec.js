"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const branches_service_1 = require("./branches.service");
describe('BranchesService', () => {
    let service;
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            providers: [branches_service_1.BranchesService],
        }).compile();
        service = module.get(branches_service_1.BranchesService);
    });
    it('should be defined', () => {
        expect(service).toBeDefined();
    });
});
//# sourceMappingURL=branches.service.spec.js.map