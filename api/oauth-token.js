import { proxy } from './mcp.js';
export default {fetch:req=>proxy(req,'token')};
