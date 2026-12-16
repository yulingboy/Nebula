import { Injectable } from '@nestjs/common';
import { WIDGET_DEFINITIONS } from '@workspace/widgets';

@Injectable()
export class WidgetDefinitionsService {
  definitions() {
    return {
      items: WIDGET_DEFINITIONS.map((definition) => ({
        type: definition.type,
        name: definition.name,
        description: definition.description,
        category: definition.category,
        icon: definition.icon,
        configVersion: definition.configVersion,
        defaultSize: definition.defaultSize,
        minSize: definition.minSize,
        defaultConfig: definition.defaultConfig,
        requiredPermissions: definition.requiredPermissions,
        requiresIntegration: definition.requiresIntegration,
      })),
    };
  }
}
