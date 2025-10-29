import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";
import { ManagedSpannerInstance, ManagedSpannerInstanceArgs } from "./spanner";

interface StackSpannerInstanceConfig extends ManagedSpannerInstanceArgs {
    /**
     * Logical name for the Pulumi resource. This does not need to match the Cloud
     * Spanner instance name, but should be unique within the stack.
     */
    resourceName: string;
}

const project = gcp.config.project;

if (!project) {
    throw new pulumi.RunError(
        "The GCP project is not configured. Set `gcp:project` in your Pulumi stack configuration.",
    );
}

const stackConfig = new pulumi.Config();
const configuredInstances =
    stackConfig.getObject<StackSpannerInstanceConfig[]>("instances") ?? [];

if (!Array.isArray(configuredInstances)) {
    throw new pulumi.RunError("Expected `instances` to be a JSON array in Pulumi configuration.");
}

const instances = configuredInstances.map((instanceConfig, index) => {
    if (!instanceConfig?.instanceArgs) {
        throw new pulumi.RunError(
            `Missing instanceArgs for Cloud Spanner instance definition at index ${index}.`,
        );
    }

    if (!instanceConfig.instanceArgs.displayName) {
        throw new pulumi.RunError(
            `Cloud Spanner instance definition "${instanceConfig.resourceName}" is missing displayName.`,
        );
    }

    if (!instanceConfig.instanceArgs.config) {
        throw new pulumi.RunError(
            `Cloud Spanner instance definition "${instanceConfig.resourceName}" is missing config.`,
        );
    }

    return new ManagedSpannerInstance(instanceConfig.resourceName, instanceConfig);
});

export const spannerInstances = instances.map((instance) => ({
    name: instance.name,
    id: instance.instance.id,
}));
