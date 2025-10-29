import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";

// Optional properties that we will ignore by default when importing an instance
// unless the stack explicitly manages them.
const OPTIONAL_INSTANCE_FIELDS: ReadonlyArray<keyof gcp.spanner.InstanceArgs | string> = [
    "autoscalingConfig",
    "defaultLeader",
    "endpointUris",
    "forceDelete",
    "instanceType",
    "labels",
    "numNodes",
    "preferredLocation",
    "processingUnits",
];

export interface ManagedSpannerInstanceArgs {
    /**
     * Arguments passed directly to gcp.spanner.Instance.
     * Be sure to include any fields that should be managed by Pulumi.
     */
    instanceArgs: gcp.spanner.InstanceArgs;

    /**
     * When provided, Pulumi will import the existing instance instead of creating
     * a new one. This should be the instance ID (or full resource ID) that
     * matches the remote Cloud Spanner instance.
     */
    importId?: pulumi.Input<string>;

    /**
     * Set to false to disable the default protect option.
     */
    protect?: boolean;

    /**
     * Additional properties that should be ignored for change detection.
     * These are merged with default ignored fields when importing.
     */
    ignoreChanges?: ReadonlyArray<string>;

    /**
     * Use when importing an instance that has configuration the stack does not
     * explicitly manage. Any properties listed here will be ignored to prevent
     * accidental updates.
     */
    unsupportedProperties?: ReadonlyArray<string>;

    /**
     * Extra CustomResourceOptions to pass to the underlying instance.
     */
    resourceOptions?: pulumi.CustomResourceOptions;
}

export interface ManagedSpannerInstanceState {
    readonly name: pulumi.Output<string>;
    readonly instance: gcp.spanner.Instance;
}

function computeIgnoreChanges(args: ManagedSpannerInstanceArgs): string[] | undefined {
    const merged = new Set<string>();

    const addAll = (items?: ReadonlyArray<string>) => {
        if (!items) {
            return;
        }
        for (const item of items) {
            merged.add(item);
        }
    };

    const resourceOpts = args.resourceOptions;
    addAll(resourceOpts?.ignoreChanges);
    addAll(args.ignoreChanges);

    if (args.importId) {
        const providedKeys = new Set(Object.keys(args.instanceArgs ?? {}));
        const defaultIgnored = OPTIONAL_INSTANCE_FIELDS.filter((field) => !providedKeys.has(field as string));

        addAll(defaultIgnored);
        addAll(args.unsupportedProperties);
    }

    return merged.size > 0 ? Array.from(merged) : undefined;
}

export class ManagedSpannerInstance extends pulumi.ComponentResource implements ManagedSpannerInstanceState {
    public readonly instance: gcp.spanner.Instance;
    public readonly name: pulumi.Output<string>;

    constructor(name: string, args: ManagedSpannerInstanceArgs, opts?: pulumi.ComponentResourceOptions) {
        super("custom:gcp:ManagedSpannerInstance", name, {}, opts);

        const protect = args.protect ?? args.resourceOptions?.protect ?? true;
        const ignoreChanges = computeIgnoreChanges(args);
        const resourceOptions: pulumi.CustomResourceOptions = {
            ...args.resourceOptions,
            parent: this,
            protect,
            ignoreChanges,
            import: args.importId ?? args.resourceOptions?.import,
        };

        this.instance = new gcp.spanner.Instance(name, args.instanceArgs, resourceOptions);
        this.name = this.instance.name;

        this.registerOutputs({
            instanceName: this.name,
        });
    }
}
