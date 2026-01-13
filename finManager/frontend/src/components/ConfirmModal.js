import React from "react";

const ConfirmModal = ({
    isOpen,
    title,
    message,
    confirmText,
    cancelText,
    onConfirm,
    onCancel,
    variant
}) => {
    if (!isOpen) return null;

    const getVariantClass = () => {
        switch (variant) {
            case 'danger':
                return 'btn-danger';
            case 'warning':
                return 'btn-warning';
            case 'success':
                return 'btn-success';
            default:
                return 'btn-primary';
        }
    };

    const getIcon = () => {
        switch (variant) {
            case 'danger':
                return '🗑️';
            case 'warning':
                return '⚠️';
            case 'success':
                return '✓';
            default:
                return 'ℹ️';
        }
    };

    return (
        <div className="modal-overlay" onClick={onCancel}>
            <div className="modal confirm-modal" onClick={(e) => e.stopPropagation()}>
                <div className="confirm-modal-content">
                    <div className={`confirm-icon ${variant || 'info'}`}>
                        {getIcon()}
                    </div>
                    <h2>{title}</h2>
                    <p>{message}</p>
                    <div className="confirm-modal-actions">
                        <button
                            type="button"
                            onClick={onCancel}
                            className="btn btn-secondary"
                        >
                            {cancelText || 'Cancel'}
                        </button>
                        <button
                            type="button"
                            onClick={onConfirm}
                            className={`btn ${getVariantClass()}`}
                        >
                            {confirmText || 'Confirm'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConfirmModal;
