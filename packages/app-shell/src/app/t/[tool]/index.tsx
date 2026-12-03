import { gated } from '@/home/ToolGate';
import { ToolRoute, useRouteToolId } from '@/tools/ToolRoute';

export default gated(useRouteToolId, ToolRoute);
