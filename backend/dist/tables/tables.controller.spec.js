"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const tables_controller_1 = require("./tables.controller");
const tables_service_1 = require("./tables.service");
describe('TablesController', () => {
    let controller;
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            controllers: [tables_controller_1.TablesController],
            providers: [tables_service_1.TablesService],
        }).compile();
        controller = module.get(tables_controller_1.TablesController);
    });
    it('should be defined', () => {
        expect(controller).toBeDefined();
    });
});
//# sourceMappingURL=tables.controller.spec.js.map