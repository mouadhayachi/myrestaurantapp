"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const tables_service_1 = require("./tables.service");
describe('TablesService', () => {
    let service;
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            providers: [tables_service_1.TablesService],
        }).compile();
        service = module.get(tables_service_1.TablesService);
    });
    it('should be defined', () => {
        expect(service).toBeDefined();
    });
});
//# sourceMappingURL=tables.service.spec.js.map